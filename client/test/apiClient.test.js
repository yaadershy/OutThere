// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import {
  ApiError, abandonAdventure, getActiveAdventures, getAdventureJournal,
  getAdventureProgress, getProfile, logout, saveJournalEntry,
} from '../src/api/client.js';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('API client returns parsed JSON and sends same-origin credentials', async () => {
  const fetch = vi.fn(async () => json({ user: { id: 'user-1' } }));
  vi.stubGlobal('fetch', fetch);

  await expect(getProfile()).resolves.toEqual({ user: { id: 'user-1' } });
  expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/v1/auth/me', expect.objectContaining({
    credentials: 'same-origin',
  }));
  expect(fetch.mock.calls[0][1].headers.get('Accept')).toBe('application/json');
});

test('API client maps structured errors to ApiError with status and code', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => json({
    error: { code: 'INVALID_CREDENTIALS', message: 'The email or password is incorrect.' },
  }, 401)));

  const failure = getProfile().catch((error) => error);
  await expect(failure).resolves.toBeInstanceOf(ApiError);
  await expect(failure).resolves.toMatchObject({
    status: 401,
    code: 'INVALID_CREDENTIALS',
    message: 'The email or password is incorrect.',
  });
});

test('API client treats 204 as an empty successful response', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })));
  await expect(logout()).resolves.toBeUndefined();
});

test('API client rejects non-JSON and malformed JSON responses as invalid responses', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('not json', {
    status: 200,
    headers: { 'Content-Type': 'text/plain' },
  })));
  await expect(getProfile()).rejects.toMatchObject({ status: 200, code: 'INVALID_RESPONSE' });

  vi.stubGlobal('fetch', vi.fn(async () => new Response('{bad json', {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })));
  await expect(getProfile()).rejects.toMatchObject({ status: 200, code: 'INVALID_RESPONSE' });
});

test('API client encodes adventure IDs and builds journal queries', async () => {
  const fetch = vi.fn(async () => json({ ok: true }));
  vi.stubGlobal('fetch', fetch);

  await abandonAdventure('a/b?x=1#part');
  expect(fetch.mock.calls[0][0]).toBe('/api/v1/adventures/a%2Fb%3Fx%3D1%23part/abandon');

  fetch.mockClear();
  await getAdventureJournal({ page: 2, limit: 6, category: 'food-and-culture' });
  expect(fetch.mock.calls[0][0]).toBe('/api/v1/adventures/journal?page=2&limit=6&category=food-and-culture');

  fetch.mockClear();
  await getActiveAdventures({ page: 3, limit: 4 });
  expect(fetch.mock.calls[0][0]).toBe('/api/v1/adventures/active?page=3&limit=4');

  fetch.mockClear();
  await getAdventureProgress();
  expect(fetch.mock.calls[0][0]).toBe('/api/v1/adventures/progress');

  fetch.mockClear();
  await saveJournalEntry('adventure/1', { reflection: 'Saved.' });
  const [url, options] = fetch.mock.calls[0];
  expect(url).toBe('/api/v1/adventures/adventure%2F1/journal');
  expect(options.method).toBe('PATCH');
  expect(JSON.parse(options.body)).toEqual({ reflection: 'Saved.' });
});
