import { once } from 'node:events';
import supertest from 'supertest';
import { createApp } from '../src/app.js';

export async function startTestApi(t, authConfig) {
  const server = createApp({ authConfig }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  const client = supertest(server);

  return (path, { method = 'GET', body, cookie, requestOrigin = authConfig.origin } = {}) => {
    const request = client[method.toLowerCase()](`/api/v1${path}`);
    if (requestOrigin) request.set('Origin', requestOrigin);
    if (cookie) request.set('Cookie', cookie);
    if (body !== undefined) request.send(body);
    return request;
  };
}
