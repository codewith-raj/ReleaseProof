import mongoose from 'mongoose';
import { createApp, log } from './app.js';
if (!process.env.MONGODB_URI)
  throw new Error(
    'Set MONGODB_URI to a MongoDB replica set connection string.',
  );
const production = process.env.NODE_ENV === 'production';
const app = createApp({
  secret: process.env.JWT_SECRET,
  production,
  origin: process.env.PUBLIC_ORIGIN ?? 'http://127.0.0.1:5173',
});
try {
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 30000,
  });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== 'isdbgrid')
    throw new Error('Replica set required');
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
} catch (error) {
  log.error(
    { errorType: error.name, code: error.code },
    'Database unavailable. Check replica set, credentials and network access.',
  );
  await mongoose.disconnect();
  process.exit(1);
}
const server = app.listen(
  Number(process.env.PORT ?? 4000),
  production ? '0.0.0.0' : '127.0.0.1',
  () => log.info({ port: server.address().port }, 'ReleaseProof listening'),
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () =>
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    }),
  );
