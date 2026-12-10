import { randomUUID } from 'node:crypto';
import { realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname } from 'node:path';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { ensureModelIndexes } from '../src/models/index.js';

const port = process.env.OUTTHERE_TEST_MONGO_PORT;
const dbPath = process.env.OUTTHERE_TEST_MONGO_PATH;

export const integrationSkip = port || dbPath ? false : 'Run npm test to start disposable MongoDB.';

export async function connectTestDatabase() {
  if (!/^\d{1,5}$/.test(port ?? '') || !dbPath || Number(port) === 0 || Number(port) > 65535) {
    throw new Error('Integration tests require the disposable MongoDB runner.');
  }
  const target = await realpath(dbPath);
  if (dirname(target) !== await realpath(tmpdir()) || !basename(target).startsWith('outthere-suite-')) {
    throw new Error('MongoDB test storage must be an OutThere temporary directory.');
  }

  const dbName = `outthere_suite_${randomUUID().replaceAll('-', '')}`;
  try {
    const { connection } = await connectDatabase(`mongodb://127.0.0.1:${port}/`, { dbName, autoCreate: false });
    const { parsed } = await connection.db.admin().command({ getCmdLineOpts: 1 });
    const actual = parsed.storage?.dbPath;
    if (!actual || await realpath(actual) !== target) throw new Error('Connected MongoDB is outside the test sandbox.');
    await ensureModelIndexes();
  } catch (error) {
    await disconnectDatabase();
    throw error;
  }
}
