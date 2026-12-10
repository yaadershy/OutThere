import assert from 'node:assert/strict';
import { test } from 'vitest';
import { apiBasePath } from '../src/api/basePath.js';

test('default and configured API paths stay same-origin', () => {
  assert.equal(apiBasePath(), '/api/v1');
  assert.equal(apiBasePath('/api/v1/'), '/api/v1');
});

test('API configuration rejects absolute URLs, network paths and URL delimiters', () => {
  for (const value of ['https://example.com/api', '//example.com/api', '/\\example.com', '/api?x=1', '/api#hash', '/\t/example.com', '/api\n']) {
    assert.throws(() => apiBasePath(value), /same-origin/);
  }
});
