import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { readEnv } from '../config/env.js';
import { seedQuests } from './seedQuests.js';

try {
  const { MONGODB_URI } = readEnv();
  await connectDatabase(MONGODB_URI);
  const { inserted, existing } = await seedQuests();
  console.log(`Quest seed complete. Catalog entries: ${inserted + existing}. Inserted: ${inserted}. Already present: ${existing}.`);
} catch (error) {
  console.error(`Quest seed failed (${error.name}). Check configuration, database access, and catalog data.`);
  process.exitCode = 1;
} finally {
  try {
    await disconnectDatabase();
  } catch {
    console.error('MongoDB disconnection failed.');
    process.exitCode = 1;
  }
}
