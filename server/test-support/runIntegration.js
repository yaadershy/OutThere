import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server-core';

const tempRoot = await realpath(tmpdir());
const dbPath = await mkdtemp(join(tempRoot, 'outthere-suite-'));
let mongo;

try {
  mongo = await MongoMemoryServer.create({
    binary: { version: '8.0.40', ...(process.env.MONGOD_BINARY && { systemBinary: process.env.MONGOD_BINARY }) },
    instance: { ip: '127.0.0.1', dbPath },
  });
  const child = spawn(process.execPath, ['--test'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      OUTTHERE_TEST_MONGO_PORT: String(mongo.instanceInfo.port),
      OUTTHERE_TEST_MONGO_PATH: dbPath,
    },
  });
  const [code] = await once(child, 'exit');
  process.exitCode = code ?? 1;
} finally {
  if (mongo) await mongo.stop({ doCleanup: false });
  const target = await realpath(dbPath);
  if (dirname(target) !== tempRoot || !basename(target).startsWith('outthere-suite-')) {
    throw new Error('Refusing to remove a directory outside the isolated MongoDB test area.');
  }
  await rm(target, { recursive: true });
}
