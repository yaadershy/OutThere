import { access } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { readAuthEnv, readEnv } from './config/env.js';
import { ensureModelIndexes } from './models/index.js';

async function start() {
  const env = readEnv();
  const authConfig = readAuthEnv(env.NODE_ENV);
  const clientDirectory = env.NODE_ENV === 'production'
    ? fileURLToPath(new URL('../../client/dist/', import.meta.url))
    : undefined;

  if (clientDirectory) {
    try {
      await access(join(clientDirectory, 'index.html'));
    } catch {
      throw new Error('Build the client before starting in production mode.');
    }
  }

  const app = createApp({ clientDirectory, authConfig });
  try {
    await connectDatabase(env.MONGODB_URI);
  } catch {
    throw new Error('MongoDB connection failed. Check MONGODB_URI and database availability.');
  }

  try {
    await ensureModelIndexes();
  } catch {
    throw new Error('MongoDB index initialization failed. Check index permissions and existing data.');
  }

  const server = createServer(app);
  server.listen(env.PORT, env.HOST);
  try {
    await once(server, 'listening');
  } catch (error) {
    throw new Error(`HTTP server failed to listen (${error.code || error.name}).`);
  }

  console.log(`OutThere listening on ${env.HOST}:${env.PORT}`);

  function shutdown() {
    server.close(async (error) => {
      try {
        await disconnectDatabase();
        if (error) process.exitCode = 1;
      } catch {
        console.error('MongoDB disconnection failed.');
        process.exitCode = 1;
      }
    });
  }

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch(async (error) => {
  console.error(error.message);
  process.exitCode = 1;
  await disconnectDatabase().catch(() => {});
});
