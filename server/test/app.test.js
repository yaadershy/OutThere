import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { readEnv } from '../src/config/env.js';

test('health reports database readiness and API errors use JSON', async () => {
  let connected = true;
  const server = createApp({ checkDatabase: () => connected }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  try {
    const ready = await fetch(`${baseUrl}/health`);
    assert.equal(ready.status, 200);
    assert.equal(ready.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await ready.json(), { status: 'ok', database: 'connected' });

    connected = false;
    const unavailable = await fetch(`${baseUrl}/health`);
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), { status: 'unavailable', database: 'disconnected' });

    const missing = await fetch(`${baseUrl}/missing`);
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error.code, 'NOT_FOUND');

    const malformed = await fetch(`${baseUrl}/missing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error.code, 'INVALID_JSON');
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

test('API and error responses carry the security headers set by the app', async () => {
  const server = createApp({ checkDatabase: () => true }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  try {
    for (const response of [
      await fetch(`${baseUrl}/health`),
      await fetch(`${baseUrl}/missing`),
    ]) {
      assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
      assert.match(response.headers.get('content-security-policy'), /script-src 'self'/);
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(response.headers.get('x-frame-options'), 'DENY');
      assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(response.headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=()');
      assert.equal(response.headers.get('x-powered-by'), null);
      await response.arrayBuffer();
    }
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

test('journal image policy allows HTTP previews only on HTTP deployments', async () => {
  for (const secure of [false, true]) {
    const server = createApp({
      checkDatabase: () => true,
      authConfig: { secure, secret: Buffer.alloc(32), origin: secure ? 'https://example.test' : 'http://localhost:5173' },
    }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/health`);
      const sources = response.headers.get('content-security-policy').match(/img-src ([^;]+)/)[1].split(' ');
      assert.ok(sources.includes('https:'));
      assert.equal(sources.includes('http:'), !secure);
      await response.arrayBuffer();
    } finally {
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
  }
});

test('invalid environment exposes field names only', () => {
  assert.throws(
    () => readEnv({ MONGODB_URI: 'private-invalid-value', PORT: '0' }),
    { message: 'Invalid environment configuration: PORT, MONGODB_URI' },
  );
});
