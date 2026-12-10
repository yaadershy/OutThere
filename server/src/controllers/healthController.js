import { getHealth } from '../services/healthService.js';

export function createHealthController(checkDatabase) {
  return (_request, response) => {
    const health = getHealth(checkDatabase);
    response.set('Cache-Control', 'no-store');
    response.status(health.status === 'ok' ? 200 : 503).json(health);
  };
}
