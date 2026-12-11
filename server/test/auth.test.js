import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { disconnectDatabase } from '../src/config/database.js';
import { readAuthEnv } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { Quest } from '../src/models/Quest.js';
import { starterQuests } from '../src/seed/quests.js';
import { loginBody, preferencesBody, registrationBody } from '../src/validation/auth.js';
import { connectTestDatabase, integrationSkip } from '../test-support/database.js';
import { startTestApi } from '../test-support/http.js';

const origin = 'https://outthere.example';

async function startApi(t) {
  const authConfig = readAuthEnv('production', {
    JWT_SECRET: randomBytes(32).toString('base64url'),
    APP_ORIGIN: origin,
  });
  return startTestApi(t, authConfig);
}

async function expectError(response, status, code) {
  assert.equal(response.status, status);
  assert.equal(response.body.error.code, code);
}

test('authentication rejects invalid input, missing credentials, and untrusted origins', async (t) => {
  const request = await startApi(t);
  const register = { method: 'POST', body: { name: ' ', email: 'invalid', password: 'short' } };
  await expectError(await request('/auth/register', register), 400, 'INVALID_INPUT');
  await expectError(await request('/auth/register', {
    ...register, body: { name: 'Tester', email: 'test@example.com', password: '😀'.repeat(19) },
  }), 400, 'INVALID_INPUT');
  const untrusted = await request('/auth/register', { ...register, requestOrigin: 'https://other.example' });
  assert.equal(untrusted.headers['access-control-allow-origin'], undefined);
  await expectError(untrusted, 403, 'UNTRUSTED_ORIGIN');
  await expectError(await request('/auth/logout', { method: 'POST', requestOrigin: null }), 403, 'UNTRUSTED_ORIGIN');
  await expectError(await request('/auth/me'), 401, 'AUTH_REQUIRED');
  await expectError(await request('/auth/me', { cookie: '__Host-outthere-session=invalid' }), 401, 'AUTH_REQUIRED');
  await expectError(await request('/auth/preferences', { method: 'PATCH', body: {} }), 401, 'AUTH_REQUIRED');
  await expectError(await request('/adventures/abc'), 401, 'AUTH_REQUIRED');
  await expectError(await request('/recommendations', { method: 'POST', body: {} }), 401, 'AUTH_REQUIRED');
});

test('login rate limit returns the standard 429 response', async (t) => {
  const request = await startApi(t);
  const login = { method: 'POST', body: {} };
  for (let attempt = 0; attempt < 10; attempt++) {
    await expectError(await request('/auth/login', login), 400, 'INVALID_INPUT');
  }
  const blocked = await request('/auth/login', login);
  assert.ok(Number(blocked.headers['retry-after']) > 0);
  await expectError(blocked, 429, 'RATE_LIMITED');
});

test('production requires a valid signing secret and HTTPS origin', () => {
  assert.throws(() => readAuthEnv('production', { JWT_SECRET: 'short' }), /JWT_SECRET, APP_ORIGIN/);
  assert.throws(() => readAuthEnv('production', {
    JWT_SECRET: randomBytes(32).toString('base64url'),
    APP_ORIGIN: 'http://outthere.example',
  }), /HTTPS/);
});

test('auth validation enforces password character and byte limits and rejects unknown fields', () => {
  const registration = { name: 'Boundary Tester', email: 'boundary@example.com' };
  assert.equal(registrationBody.safeParse({ ...registration, password: 'a'.repeat(11) }).success, false);
  assert.equal(registrationBody.safeParse({ ...registration, password: 'a'.repeat(12) }).success, true);
  assert.equal(registrationBody.safeParse({ ...registration, password: 'é'.repeat(36) }).success, true);
  assert.equal(registrationBody.safeParse({ ...registration, password: 'é'.repeat(37) }).success, false);
  assert.equal(registrationBody.safeParse({ ...registration, password: 'a'.repeat(12), role: 'admin' }).success, false);
  assert.equal(registrationBody.safeParse({ ...registration, email: 'not-an-email', password: 'a'.repeat(12) }).success, false);
  assert.equal(loginBody.safeParse({ email: ' Boundary@Example.com ', password: 'x' }).success, true);
  assert.equal(loginBody.safeParse({ email: 'boundary@example.com', password: '' }).success, false);
  assert.equal(preferencesBody.safeParse({}).success, false);
  assert.equal(preferencesBody.safeParse({ preferences: {} }).success, false);
  assert.equal(preferencesBody.safeParse({ interests: ['nature', 'nature'] }).success, false);
  assert.equal(preferencesBody.safeParse({ preferences: { availableMinutes: 0 } }).success, false);
  assert.equal(preferencesBody.safeParse({ preferences: { maxBudgetInr: -1 } }).success, false);
  assert.equal(preferencesBody.safeParse({ preferences: { mood: null } }).success, true);
});

test('MongoDB authentication: registration, login, ownership and revocation', {
  skip: integrationSkip,
}, async (t) => {
  await connectTestDatabase();
  t.after(disconnectDatabase);
  const request = await startApi(t);
  const password = 'correct horse battery staple';
  const owner = { name: 'Owner', email: ' Owner@Example.com ', password };
  const register = (body) => request('/auth/register', { method: 'POST', body });
  const login = (body, cookie) => request('/auth/login', { method: 'POST', body, cookie });
  const getCookie = (response) => response.headers['set-cookie'][0].split(';', 1)[0];

  const created = await register(owner);
  assert.equal(created.status, 201);
  assert.equal(created.headers['cache-control'], 'no-store');
  assert.match(created.headers['set-cookie'][0], /^__Host-outthere-session=.*; Max-Age=1800;/);
  assert.match(created.headers['set-cookie'][0], /; Path=\/;.*; HttpOnly; Secure; SameSite=Lax/);
  assert.doesNotMatch(created.headers['set-cookie'][0], /Domain=/i);
  const ownerCookie = getCookie(created);
  const initial = created.body.user;
  assert.equal(initial.email, 'owner@example.com');
  assert.equal(initial.passwordHash, undefined);
  const stored = await User.findById(initial.id).select('+passwordHash');
  assert.match(stored.passwordHash, /^\$2b\$12\$/);
  assert.notEqual(stored.passwordHash, password);
  await expectError(await register({ ...owner, email: 'OWNER@example.com' }), 409, 'EMAIL_IN_USE');
  await expectError(await login({ email: owner.email, password: 'incorrect' }), 401, 'INVALID_CREDENTIALS');
  await expectError(await login({ email: 'missing@example.com', password }), 401, 'INVALID_CREDENTIALS');

  const signedIn = await login({ email: owner.email, password }, ownerCookie);
  assert.equal(signedIn.status, 200);
  assert.equal(signedIn.body.user.passwordHash, undefined);
  const cookie = getCookie(signedIn);
  await expectError(await request('/auth/me', { cookie: ownerCookie }), 401, 'AUTH_REQUIRED');
  assert.equal((await request('/auth/me', { cookie })).body.user.id, initial.id);

  const update = (body, currentCookie = cookie) => request('/auth/preferences', {
    method: 'PATCH', cookie: currentCookie, body,
  });
  const updated = await update({ interests: ['nature'], preferences: { mood: 'calm', maxBudgetInr: 0 } });
  assert.equal(updated.status, 200);
  assert.deepEqual(updated.body.user.preferences, { mood: 'calm', maxBudgetInr: 0 });
  const partial = await update({ preferences: { mood: null, availableMinutes: 30 } });
  assert.deepEqual(partial.body.user.preferences, { maxBudgetInr: 0, availableMinutes: 30 });

  const other = await register({ ...owner, name: 'Other', email: 'other@example.com' });
  assert.equal(other.status, 201);
  const otherCookie = getCookie(other);
  await expectError(await update({ userId: initial.id, preferences: { mood: 'social' } }, otherCookie), 400, 'INVALID_INPUT');
  const otherUpdate = await update({ preferences: { mood: 'social' } }, otherCookie);
  assert.equal(otherUpdate.body.user.preferences.mood, 'social');
  const profile = await request('/auth/me', { cookie });
  assert.equal(profile.body.user.preferences.mood, undefined);

  const quest = await Quest.create(starterQuests[0]);
  const accepted = await request('/adventures', { method: 'POST', cookie, body: { questId: quest.id } });
  assert.equal(accepted.status, 201);
  const path = '/adventures/' + accepted.body.adventure._id;
  await expectError(await request(path, { cookie: otherCookie }), 404, 'ADVENTURE_NOT_FOUND');
  await expectError(await request(path + '/complete', { method: 'POST', body: {}, cookie: otherCookie }), 404, 'ADVENTURE_NOT_FOUND');
  await expectError(await request(path + '/abandon', { method: 'POST', cookie: otherCookie }), 404, 'ADVENTURE_NOT_FOUND');
  const completed = await request(path + '/complete', { method: 'POST', body: {}, cookie });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.adventure.status, 'completed');

  await t.test('recommendations validate inputs, avoid immediate repeats and respect per-user history', async () => {
    const alternate = await Quest.create(starterQuests.find(({ slug }) => slug === 'neighborhood-shape-walk'));
    const constraints = {
      mood: 'curious', availableMinutes: 20, maxBudgetInr: 0, interests: ['nature'],
      environment: 'outdoor', company: 'solo', difficulty: 'easy',
    };
    const recommend = (body, session = cookie) => request('/recommendations', { method: 'POST', cookie: session, body });
    await expectError(await recommend({ ...constraints, maxBudgetInr: -1 }), 400, 'INVALID_INPUT');
    const first = await recommend(constraints);
    assert.equal(first.status, 200);
    assert.equal(first.body.quest._id, alternate.id);

    const empty = await recommend({ ...constraints, availableMinutes: 1 });
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.body, { quest: null, reason: 'NO_ELIGIBLE_QUESTS' });

    const rerolled = await recommend(constraints);
    assert.equal(rerolled.status, 200);
    const second = rerolled.body;
    assert.equal(second.quest._id, quest.id);
    assert.equal(second.recentlyCompleted, true);
    assert.equal(second.repeatedPrevious, false);

    const parallel = await Promise.all([recommend(constraints), recommend(constraints)]);
    assert.ok(parallel.every(({ status }) => status === 200));
    const options = parallel.map((response) => response.body);
    assert.deepEqual(new Set(options.map(({ quest }) => quest._id)), new Set([quest.id, alternate.id]));

    assert.equal((await User.findOne({ email: 'other@example.com' }).select('+lastRecommendedQuest')).lastRecommendedQuest, undefined);
    const otherResult = await recommend({ ...constraints, interests: ['nature'] }, otherCookie);
    assert.equal(otherResult.status, 200);
    assert.equal(otherResult.body.recentlyCompleted, false);
  });

  const logout = await request('/auth/logout', { method: 'POST', cookie });
  assert.equal(logout.status, 204);
  assert.match(logout.headers['set-cookie'][0], /^__Host-outthere-session=;/);
  await expectError(await request('/auth/me', { cookie }), 401, 'AUTH_REQUIRED');
  assert.equal((await request('/auth/me', { cookie: otherCookie })).status, 200);
});
