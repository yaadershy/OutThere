import { apiBasePath } from './basePath.js';

const baseUrl = apiBasePath(import.meta.env.VITE_API_BASE_URL);

export class ApiError extends Error {
  constructor(status, details) {
    super(details?.message || 'The API request failed.');
    this.name = 'ApiError';
    this.status = status;
    this.code = details?.code;
  }
}

async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  if (response.status === 204) return undefined;

  const type = response.headers.get('Content-Type') || '';
  let payload = null;
  if (type.includes('application/json')) {
    try {
      payload = await response.json();
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  if (payload === null) {
    throw new ApiError(response.status, { code: 'INVALID_RESPONSE', message: 'OutThere returned an unexpected response. Try again.' });
  }
  if (!response.ok) {
    throw new ApiError(response.status, payload?.error);
  }

  return payload;
}

export function getProfile(options) {
  return apiRequest('/auth/me', options);
}

export function submitCredentials(mode, credentials) {
  return postJson(`/auth/${mode}`, credentials);
}

export function savePreferences(preferences) {
  return apiRequest('/auth/preferences', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(preferences),
  });
}

export function logout() {
  return apiRequest('/auth/logout', { method: 'POST' });
}

export function requestQuest(preferences, { reroll = false, signal } = {}) {
  return postJson(reroll ? '/recommendations/reroll' : '/recommendations', preferences, signal);
}

export function acceptQuest(questId, { signal } = {}) {
  return postJson('/adventures', { questId }, signal);
}

function postJson(path, body, signal) {
  return sendJson(path, 'POST', body, signal);
}

function sendJson(path, method, body, signal) {
  return apiRequest(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
}

export function getAdventureProgress(options) {
  return apiRequest('/adventures/progress', options);
}

function listAdventures(kind, { page = 1, limit = 20, category, signal } = {}) {
  const query = new URLSearchParams({ page, limit });
  if (category) query.set('category', category);
  return apiRequest(`/adventures/${kind}?${query}`, { signal });
}

export function getActiveAdventures(options) {
  return listAdventures('active', options);
}

export function getAdventureJournal(options) {
  return listAdventures('journal', options);
}

export function completeAdventure(id, { signal } = {}) {
  return postJson(`/adventures/${encodeURIComponent(id)}/complete`, {}, signal);
}

export function abandonAdventure(id, { signal } = {}) {
  return apiRequest(`/adventures/${encodeURIComponent(id)}/abandon`, { method: 'POST', signal });
}

export function saveJournalEntry(id, fields, { signal } = {}) {
  return sendJson(`/adventures/${encodeURIComponent(id)}/journal`, 'PATCH', fields, signal);
}
