import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { Types } from 'mongoose';
import { disconnectDatabase } from '../src/config/database.js';
import { Adventure } from '../src/models/Adventure.js';
import { Quest } from '../src/models/Quest.js';
import { starterQuests } from '../src/seed/quests.js';
import { getAdventureProgress } from '../src/services/adventureService.js';
import { adventurePagination, journalBody, journalPagination } from '../src/validation/adventures.js';
import { connectTestDatabase, integrationSkip } from '../test-support/database.js';
import { startTestApi } from '../test-support/http.js';

const origin = 'http://localhost:5173';

async function expectJson(response, status) {
  const { body } = response;
  assert.equal(response.status, status, JSON.stringify(body));
  return body;
}

async function expectError(response, status, code) {
  const body = await expectJson(response, status);
  assert.equal(body.error.code, code);
}

test('adventure validation coerces pagination and enforces journal update boundaries', () => {
  assert.deepEqual(adventurePagination.parse({}), { page: 1, limit: 20 });
  assert.deepEqual(adventurePagination.parse({ page: '2', limit: '100' }), { page: 2, limit: 100 });
  for (const query of [
    { page: '0' }, { page: '01' }, { page: '1.5' }, { page: '-1' }, { page: '1000001' },
    { limit: '0' }, { limit: '01' }, { limit: '101' }, { userId: '507f1f77bcf86cd799439011' },
  ]) {
    assert.equal(adventurePagination.safeParse(query).success, false, JSON.stringify(query));
  }
  assert.deepEqual(journalPagination.parse({ category: 'nature' }), { page: 1, limit: 20, category: 'nature' });
  assert.equal(journalPagination.safeParse({ category: 'unknown' }).success, false);

  assert.equal(journalBody.safeParse({}).success, false);
  assert.equal(journalBody.safeParse({ experienceRating: 0 }).success, false);
  assert.equal(journalBody.safeParse({ experienceRating: 6 }).success, false);
  assert.equal(journalBody.safeParse({ experienceRating: 5 }).success, true);
  assert.equal(journalBody.safeParse({ experienceRating: null }).success, true);
  assert.equal(journalBody.safeParse({ imageUrl: null }).success, true);
  assert.equal(journalBody.safeParse({ imageUrl: 'https://user:pass@example.com/image.png' }).success, false);
  assert.equal(journalBody.safeParse({ imageUrl: 'javascript:alert(1)' }).success, false);
  assert.equal(journalBody.safeParse({ status: 'completed' }).success, false);
});

test('adventure REST API supports recommendation through journal and prevents duplicate XP', {
  skip: integrationSkip,
}, async (t) => {
  await connectTestDatabase();
  t.after(disconnectDatabase);
  const fixtures = starterQuests.filter(({ slug }) =>
    ['neighborhood-nature-notes', 'neighborhood-shape-walk'].includes(slug));
  const quests = await Quest.create(fixtures);
  const inactive = await Quest.create({ ...fixtures[0], slug: 'inactive-fixture', active: false });

  const request = await startTestApi(t, { origin, secret: randomBytes(32), secure: false });

  async function register(name) {
    const response = await request('/auth/register', {
      method: 'POST', body: { name, email: `${name}@example.com`, password: 'integration fixture passphrase' },
    });
    const { user } = await expectJson(response, 201);
    return { user, cookie: response.headers['set-cookie'][0].split(';', 1)[0] };
  }

  const { user, cookie } = await register('owner');
  const { cookie: foreignCookie } = await register('another');
  const send = (path, method, body, session = cookie) => request(path, { method, body, cookie: session });
  const accept = (questId, session = cookie) => send('/adventures', 'POST', { questId }, session);
  const preferences = {
    mood: 'curious', availableMinutes: 20, maxBudgetInr: 0, interests: ['exploration'],
    environment: 'outdoor', company: 'solo', difficulty: 'easy',
  };

  const first = await expectJson(await send('/recommendations', 'POST', preferences), 200);
  const rerolled = await expectJson(await send('/recommendations/reroll', 'POST', preferences), 200);
  assert.notEqual(first.quest._id, rerolled.quest._id);
  await expectError(await accept(inactive.id), 404, 'USER_OR_QUEST_NOT_FOUND');
  await expectError(
    await send('/adventures', 'POST', { questId: first.quest._id, awardedXp: 999 }),
    400, 'INVALID_INPUT',
  );

  const { adventure: accepted } = await expectJson(await accept(first.quest._id), 201);
  const { adventure: toAbandon } = await expectJson(await accept(rerolled.quest._id), 201);
  const { adventure: foreign } = await expectJson(await accept(first.quest._id, foreignCookie), 201);
  assert.equal(accepted.status, 'accepted');
  assert.equal(accepted.awardedXp, 0);
  await expectError(await accept(first.quest._id), 409, 'QUEST_ALREADY_ACCEPTED');
  const path = '/adventures/' + accepted._id;
  const abandonPath = '/adventures/' + toAbandon._id;

  assert.equal((await expectJson(await send(path, 'GET'), 200)).adventure._id, accepted._id);
  await expectError(await request('/adventures/active'), 401, 'AUTH_REQUIRED');
  await expectError(await request('/adventures/history'), 401, 'AUTH_REQUIRED');
  await expectError(await send(path, 'GET', undefined, foreignCookie), 404, 'ADVENTURE_NOT_FOUND');
  await expectError(await send(path + '/complete', 'POST', {}, foreignCookie), 404, 'ADVENTURE_NOT_FOUND');
  await expectError(await send(path + '/abandon', 'POST', undefined, foreignCookie), 404, 'ADVENTURE_NOT_FOUND');
  await expectError(await send(path + '/journal', 'PATCH', { reflection: 'Other user' }, foreignCookie), 404, 'ADVENTURE_NOT_FOUND');
  await expectError(await send('/adventures/invalid', 'GET'), 400, 'INVALID_ID');
  await expectError(await send('/adventures/%FF', 'GET'), 400, 'INVALID_REQUEST');
  await expectError(await send('/adventures/active?limit=101', 'GET'), 400, 'INVALID_INPUT');
  await expectError(await send('/adventures/history?page=1&page=2', 'GET'), 400, 'INVALID_INPUT');
  await expectError(await send('/adventures/history?userId=' + foreign.user, 'GET'), 400, 'INVALID_INPUT');

  const active = await expectJson(await send('/adventures/active', 'GET'), 200);
  assert.deepEqual(active.pagination, { page: 1, limit: 20, total: 2, totalPages: 1 });
  assert.deepEqual(new Set(active.adventures.map(({ _id }) => _id)), new Set([accepted._id, toAbandon._id]));
  assert.ok(active.adventures.every(({ questDetails }) => questDetails.title && questDetails.safetyNotes));
  assert.deepEqual(await expectJson(await send('/recommendations/reroll', 'POST', preferences), 200), {
    quest: null, reason: 'NO_ELIGIBLE_QUESTS',
  });
  const foreignRecommendation = await expectJson(await send('/recommendations', 'POST', preferences, foreignCookie), 200);
  assert.equal(foreignRecommendation.quest._id, rerolled.quest._id);
  assert.equal((await expectJson(await send('/adventures/history', 'GET'), 200)).pagination.total, 0);
  await expectError(await send(path + '/journal', 'PATCH', { reflection: 'Too soon' }), 409, 'JOURNAL_REQUIRES_COMPLETION');
  await expectError(await send(path + '/complete', 'POST', { awardedXp: 999 }), 400, 'INVALID_INPUT');

  const originalXp = quests.find(({ id }) => id === first.quest._id).xpReward;
  await Quest.updateOne({ _id: first.quest._id }, { $set: { xpReward: originalXp + 10, estimatedCostInr: 100 } });
  const attempts = await Promise.all([
    send(path + '/complete', 'POST', { reflection: 'First request', experienceRating: 4 }),
    send(path + '/complete', 'POST', { reflection: 'Second request', experienceRating: 5 }),
  ]);
  const responses = await Promise.all(attempts.map((response) => expectJson(response, 200)));
  const completed = responses[0].adventure;
  assert.deepEqual(responses[1].adventure, completed);
  assert.equal(completed.status, 'completed');
  assert.equal(completed.awardedXp, originalXp);
  const retry = await expectJson(await send(path + '/complete', 'POST'), 200);
  assert.deepEqual(retry.adventure, completed);
  assert.equal(await Adventure.countDocuments({ user: user.id, status: 'completed' }), 1);
  assert.equal((await getAdventureProgress(user.id)).totalXp, originalXp);
  await expectError(await send(path + '/abandon', 'POST'), 409, 'ADVENTURE_ALREADY_FINISHED');

  const updated = await expectJson(await send(path + '/journal', 'PATCH', { reflection: '  Edited reflection  ' }), 200);
  assert.equal(updated.adventure.reflection, 'Edited reflection');
  assert.equal(updated.adventure.experienceRating, completed.experienceRating);
  const rated = await expectJson(await send(path + '/journal', 'PATCH', { experienceRating: 3 }), 200);
  assert.equal(rated.adventure.reflection, 'Edited reflection');
  assert.equal(rated.adventure.experienceRating, 3);
  assert.equal(rated.adventure.completedAt, completed.completedAt);
  assert.equal(rated.adventure.awardedXp, originalXp);
  await expectError(await send(path + '/journal', 'PATCH', {}), 400, 'INVALID_INPUT');
  await expectError(await send(path + '/journal', 'PATCH', { experienceRating: 6 }), 400, 'INVALID_INPUT');
  await expectError(await send(path + '/journal', 'PATCH', { status: 'accepted' }), 400, 'INVALID_INPUT');

  const abandoned = await expectJson(await send(abandonPath + '/abandon', 'POST'), 200);
  assert.equal(abandoned.adventure.status, 'abandoned');
  assert.equal(abandoned.adventure.awardedXp, 0);
  await expectError(await send(abandonPath + '/complete', 'POST', {}), 409, 'ADVENTURE_ALREADY_FINISHED');
  await expectError(await send(abandonPath + '/journal', 'PATCH', { experienceRating: 4 }), 409, 'JOURNAL_REQUIRES_COMPLETION');
  assert.equal((await expectJson(await send('/adventures/active', 'GET'), 200)).pagination.total, 0);

  const page1 = await expectJson(await send('/adventures/history?page=1&limit=1', 'GET'), 200);
  const page2 = await expectJson(await send('/adventures/history?page=2&limit=1', 'GET'), 200);
  const page3 = await expectJson(await send('/adventures/history?page=3&limit=1', 'GET'), 200);
  assert.deepEqual(page1.pagination, { page: 1, limit: 1, total: 2, totalPages: 2 });
  assert.equal(page1.adventures[0]._id, toAbandon._id);
  assert.equal(page2.adventures[0]._id, accepted._id);
  assert.deepEqual(page3.adventures, []);
  assert.equal((await expectJson(await send('/adventures/history', 'GET', undefined, foreignCookie), 200)).pagination.total, 0);
  assert.equal((await expectJson(await accept(first.quest._id), 201)).adventure.status, 'accepted');
  assert.equal((await expectJson(await send(path, 'GET'), 200)).adventure.status, 'completed');
  const progress = await expectJson(await send('/adventures/progress', 'GET'), 200);
  assert.equal(progress.totalCompleted, 1);
  assert.equal(progress.totalXp, originalXp);
  assert.deepEqual(progress.categoryCounts, [{ category: completed.questCategory, completions: 1 }]);
  assert.equal(progress.achievementProgress.find(({ id }) => id === 'zero-budget-hero').current, 1);
  assert.deepEqual(await expectJson(await send('/adventures/progress', 'GET'), 200), progress);
  await expectError(await request('/adventures/progress'), 401, 'AUTH_REQUIRED');
  const journal = await expectJson(await send('/adventures/journal?limit=1&category=' + completed.questCategory, 'GET'), 200);
  assert.equal(journal.pagination.total, 1);
  assert.equal(journal.adventures[0].reflection, 'Edited reflection');
  assert.equal((await expectJson(await send('/adventures/journal?category=kindness', 'GET'), 200)).pagination.total, 0);
  await expectError(await send('/adventures/journal?category=invalid', 'GET'), 400, 'INVALID_INPUT');
  assert.equal((await expectJson(await send('/adventures/journal', 'GET', undefined, foreignCookie), 200)).pagination.total, 0);
  const emptyPassport = await expectJson(await send('/adventures/progress', 'GET', undefined, foreignCookie), 200);
  assert.equal(emptyPassport.totalXp, 0);
  assert.equal(emptyPassport.totalCompleted, 0);
  assert.deepEqual(emptyPassport.stamps, []);
  assert.ok(emptyPassport.achievementProgress.every(({ earned, current }) => !earned && current === 0));
  await expectError(await request('/adventures/journal'), 401, 'AUTH_REQUIRED');
  const image = await expectJson(await send(path + '/journal', 'PATCH', { imageUrl: 'https://example.com/postcard.png' }), 200);
  assert.equal(image.adventure.imageUrl, 'https://example.com/postcard.png');
  const cleared = await expectJson(await send(path + '/journal', 'PATCH', { imageUrl: null, experienceRating: null }), 200);
  assert.equal(cleared.adventure.imageUrl, undefined);
  assert.equal(cleared.adventure.experienceRating, undefined);
  assert.equal(cleared.adventure.reflection, 'Edited reflection');
  await Adventure.collection.updateOne({ _id: new Types.ObjectId(accepted._id) }, { $unset: { questCostInr: '' } });
  const legacyPassport = await expectJson(await send('/adventures/progress', 'GET'), 200);
  assert.equal(legacyPassport.totalXp, originalXp);
  assert.equal(legacyPassport.achievementProgress.find(({ id }) => id === 'zero-budget-hero').current, 0);
  await Quest.updateOne({ _id: first.quest._id }, { $set: { estimatedCostInr: 0 } });
  assert.deepEqual(await expectJson(await send('/adventures/progress', 'GET'), 200), legacyPassport);

  await t.test('the fifth free completion unlocks its achievement once across repeated requests', async () => {
    let attempt = foreign;
    let earnedXp = 0;
    for (let completedCount = 1; completedCount <= 5; completedCount++) {
      const endpoint = `/adventures/${attempt._id}/complete`;
      const results = await Promise.all([
        send(endpoint, 'POST', {}, foreignCookie),
        send(endpoint, 'POST', {}, foreignCookie),
      ]);
      for (const result of results) {
        const { adventure } = await expectJson(result, 200);
        assert.equal(adventure.awardedXp, attempt.promisedXp);
      }
      earnedXp += attempt.promisedXp;

      const passport = await expectJson(await send('/adventures/progress', 'GET', undefined, foreignCookie), 200);
      const free = passport.achievementProgress.find(({ id }) => id === 'zero-budget-hero');
      assert.equal(free.current, completedCount);
      assert.equal(free.earned, completedCount === 5);
      assert.equal(passport.totalCompleted, completedCount);
      assert.equal(passport.totalXp, earnedXp);
      if (completedCount < 5) {
        ({ adventure: attempt } = await expectJson(await accept(first.quest._id, foreignCookie), 201));
      } else {
        assert.deepEqual(await expectJson(await send('/adventures/progress', 'GET', undefined, foreignCookie), 200), passport);
      }
    }
    assert.deepEqual(await expectJson(await send('/adventures/progress', 'GET'), 200), legacyPassport);
  });
});
