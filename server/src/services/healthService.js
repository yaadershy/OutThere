import { isDatabaseConnected } from '../config/database.js';

export function getHealth(checkDatabase = isDatabaseConnected) {
  return checkDatabase()
    ? { status: 'ok', database: 'connected' }
    : { status: 'unavailable', database: 'disconnected' };
}
