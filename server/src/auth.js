import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { User } from './models.js';
import { credentials, register, profile } from './validation.js';
import { ApiError } from './errors.js';
export const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });
function publicUser(u) {
  return { id: String(u._id), email: u.email, name: u.name };
}
export function authApi(secret, production) {
  const router = Router(),
    opts = {
      httpOnly: true,
      sameSite: 'strict',
      secure: production,
      path: '/',
    };
  const attempts = rateLimit({
    windowMs: 15 * 60000,
    limit: 40,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT',
        message: 'Too many authentication attempts. Try again later.',
      },
    },
  });
  function login(res, user, status) {
    const token = jwt.sign({}, secret, {
      subject: String(user._id),
      expiresIn: '8h',
      issuer: 'releaseproof',
      algorithm: 'HS256',
    });
    res.cookie('rp_session', token, { ...opts, maxAge: 8 * 3600000 });
    return ok(res, publicUser(user), status);
  }
  router.post('/auth/register', attempts, async (req, res) => {
    const { name, email, password } = register.parse(req.body);
    const u = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
    });
    login(res, u, 201);
  });
  router.post('/auth/login', attempts, async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const u = await User.findOne({ email }).select('+passwordHash');
    if (!u || !(await bcrypt.compare(password, u.passwordHash)))
      throw new ApiError(401, 'Email or password is incorrect.', 'AUTH_FAILED');
    login(res, u);
  });
  router.use(async (req, res, next) => {
    try {
      req.owner = jwt.verify(req.cookies.rp_session, secret, {
        issuer: 'releaseproof',
        algorithms: ['HS256'],
      }).sub;
    } catch {
      throw new ApiError(401, 'Sign in to your workspace.', 'UNAUTHENTICATED');
    }
    next();
  });
  router.get('/auth/me', async (req, res) => {
    const u = await User.findById(req.owner);
    if (!u) throw new ApiError(401, 'Session expired.');
    ok(res, publicUser(u));
  });
  router.patch('/auth/me', async (req, res) =>
    ok(
      res,
      publicUser(
        await User.findByIdAndUpdate(req.owner, profile.parse(req.body), {
          returnDocument: 'after',
        }),
      ),
    ),
  );
  router.post('/auth/logout', (_req, res) => {
    res.clearCookie('rp_session', opts);
    ok(res, null);
  });
  return router;
}
