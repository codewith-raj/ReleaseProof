import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { startMongo } from './local-mongo.js';
if (existsSync('.env')) process.loadEnvFile('.env');
const mongo = process.env.MONGODB_URI ? null : await startMongo(true);
const env = {
  ...process.env,
  MONGODB_URI: process.env.MONGODB_URI ?? mongo?.getUri('releaseproof'),
  JWT_SECRET: process.env.JWT_SECRET || randomBytes(40).toString('hex'),
  PUBLIC_ORIGIN: 'http://127.0.0.1:5173',
  PORT: '4000',
};
const api = spawn(process.execPath, ['server/src/start.js'], {
  env,
  stdio: 'inherit',
});
const ui = spawn(process.execPath, ['node_modules/vite/bin/vite.js'], {
  env,
  stdio: 'inherit',
});
let exiting = false;
async function close(code = 0) {
  if (exiting) return;
  exiting = true;
  api.kill();
  ui.kill();
  if (mongo) await mongo.stop({ doCleanup: false });
  process.exit(code ?? 1);
}
api.on('exit', close);
ui.on('exit', close);
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => close());
