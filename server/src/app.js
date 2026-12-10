import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import pino from 'pino';
import path from 'node:path';
import { ZodError } from 'zod';
import { authApi, ok } from './auth.js';
import { routes } from './routes.js';
import { ApiError } from './errors.js';
export const log = pino({
  redact: ['password', 'cookie', 'authorization', 'MONGODB_URI', 'JWT_SECRET'],
});
export function createApp({ secret, production = false, origin }) {
  if (!secret || Buffer.byteLength(secret) < 32)
    throw new Error('JWT_SECRET must contain at least 32 bytes.');
  if (production && (!origin || new URL(origin).protocol !== 'https:'))
    throw new Error('Production PUBLIC_ORIGIN must be HTTPS.');
  const app = express();
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { 'upgrade-insecure-requests': production ? [] : null },
      },
    }),
  );
  const api = express.Router();
  app.use('/api/v1', api);
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.get('/health', (_req, res) => ok(res, { status: 'up' }));
  api.get('/ready', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    ok(
      res,
      { database: ready ? 'connected' : 'unavailable' },
      ready ? 200 : 503,
    );
  });
  api.use(
    rateLimit({
      limit: 600,
      windowMs: 60000,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: {
        success: false,
        error: { code: 'RATE_LIMIT', message: 'Too many requests.' },
      },
    }),
  );
  api.use((req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (
        req.get('X-ReleaseProof') !== 'workspace' ||
        (req.get('Origin') && req.get('Origin') !== origin)
      )
        throw new ApiError(
          403,
          'Request origin or CSRF header rejected.',
          'CSRF',
        );
      if (!req.is('application/json'))
        throw new ApiError(415, 'Send application/json.', 'CONTENT_TYPE');
    }
    next();
  });
  api.use(
    express.json({ limit: '1mb' }),
    cookieParser(),
    authApi(secret, production),
    routes,
  );
  app.use('/api', () => {
    throw new ApiError(404, 'API endpoint unavailable.', 'NOT_FOUND');
  });
  const dist = path.resolve('client/dist');
  app.use(express.static(dist));
  app.get('/{*path}', (req, res, next) => {
    if (path.extname(req.path)) return next();
    res.sendFile(path.join(dist, 'index.html'));
  });
  app.use((err, req, res, _next) => {
    const duplicate = err?.code === 11000,
      invalid = err instanceof ZodError;
    const status = invalid ? 400 : duplicate ? 409 : (err.status ?? 500);
    if (status >= 500)
      log.error(
        { method: req.method, status, errorType: err.name },
        'Request failed',
      );
    res.status(status).json({
      success: false,
      error: {
        code: invalid
          ? 'VALIDATION_ERROR'
          : duplicate
            ? 'CONFLICT'
            : err instanceof ApiError
              ? err.code
              : 'REQUEST_ERROR',
        message: invalid
          ? err.issues
              .map((i) => i.path.join('.') + ' ' + i.message)
              .join('; ')
              .slice(0, 400)
          : duplicate
            ? 'An account with these details already exists.'
            : err instanceof ApiError
              ? err.message
              : status === 413
                ? 'Request body is too large.'
                : status === 400
                  ? 'Malformed JSON request.'
                  : 'Request could not be completed.',
      },
    });
  });
  return app;
}
