import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
export async function startMongo(persistent = false) {
  const windows = 'C:/Program Files/MongoDB/Server/8.0/bin/mongod.exe';
  const systemBinary =
    process.env.MONGOMS_SYSTEM_BINARY ||
    (existsSync(windows) ? windows : undefined);
  const opts = {};
  if (persistent) {
    opts.dbPath = resolve('.local/mongo');
    mkdirSync(opts.dbPath, { recursive: true });
    opts.port = 27048;
  }
  const mongo = await MongoMemoryReplSet.create({
    instanceOpts: [opts],
    binary: { systemBinary, version: '8.0.11' },
    replSet: { count: 1, storageEngine: 'wiredTiger', ip: '127.0.0.1' },
  });
  return mongo;
}
