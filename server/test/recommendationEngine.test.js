import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recommendQuest } from '../src/services/recommendationEngine.js';
import { recommendationBody } from '../src/validation/recommendations.js';

const now = Date.UTC(2026, 11, 10);
const day = 24 * 60 * 60 * 1000;
const preferences = {
  mood: 'curious', availableMinutes: 30, maxBudgetInr: 100,
  interests: ['nature'], environment: 'outdoor', company: 'solo', difficulty: 'easy',
};

function quest(id, fields = {}) {
  return {
    _id: id, active: true, estimatedDurationMinutes: 30, estimatedCostInr: 100,
    companyModes: ['solo', 'group'], environment: 'outdoor', moodTags: ['curious'],
    category: 'nature', difficulty: 'easy', ...fields,
  };
}

function completed(id, daysAgo, experienceRating, questCategory = 'nature') {
  return { quest: id, questCategory, experienceRating, completedAt: new Date(now - daysAgo * day) };
}

function recommend(quests, options = {}) {
  return recommendQuest({ quests, preferences, random: () => 0, now, ...options });
}

test('time, budget, active state, company, and environment are hard filters', () => {
  const ineligible = [
    quest('late', { estimatedDurationMinutes: 31 }),
    quest('costly', { estimatedCostInr: 101 }),
    quest('inactive', { active: false }),
    quest('group', { companyModes: ['group'] }),
    quest('indoor', { environment: 'indoor' }),
  ];
  for (const candidate of ineligible) {
    assert.deepEqual(recommend([candidate]), { quest: null, reason: 'NO_ELIGIBLE_QUESTS' });
  }
  const eligible = quest('exact-limits', { moodTags: ['calm'], difficulty: 'challenging' });
  assert.equal(recommend([...ineligible, eligible], { random: () => 0.999 }).quest, eligible);
});

test('zero budget allows free quests and no eligible result does not sample randomness', () => {
  const random = () => assert.fail('Should not sample an empty result');
  assert.deepEqual(recommend([], { random }), { quest: null, reason: 'NO_ELIGIBLE_QUESTS' });
  const options = { preferences: { ...preferences, maxBudgetInr: 0 } };
  assert.equal(recommend([quest('paid', { estimatedCostInr: 1 }), quest('free', { estimatedCostInr: 0 })], options).quest._id, 'free');
});

test('factor scores use the configured weights and history category averages', () => {
  const result = recommend([quest('a', { difficulty: 'moderate' })], {
    history: [completed('a', 15, 5), completed('b', 40, 1), completed('c', 20),
      completed('d', 40, 5, 'creative'), completed('e', 20, 0)],
  });
  assert.deepEqual(result.factors, { mood: 1, interests: 1, novelty: 0.5, categoryRating: 0.5, difficulty: 0.5 });
  assert.equal(result.score, 0.775);

  const mismatch = recommend([quest('e', { moodTags: ['calm'], category: 'food', difficulty: 'challenging' })]);
  assert.deepEqual(mismatch.factors, { mood: 0, interests: 0, novelty: 1, categoryRating: 0.5, difficulty: 0 });
  assert.equal(mismatch.score, 0.275);
});

test('cold start uses neutral ratings and neutral interest compatibility when no interests are selected', () => {
  const result = recommend([quest('a')], { preferences: { ...preferences, interests: [] } });
  assert.deepEqual(result.factors, { mood: 1, interests: 0.5, novelty: 1, categoryRating: 0.5, difficulty: 1 });
  assert.equal(result.score, 0.8);
});

test('an otherwise identical mood mismatch falls outside the matching quest shortlist', () => {
  const calm = quest('calm', { moodTags: ['calm'] });
  const curious = quest('curious', { moodTags: ['curious'] });
  const result = recommend([calm, curious], { random: () => 0.999999 });
  assert.equal(result.quest, curious);
  assert.equal(result.factors.mood, 1);
  const mismatch = recommend([calm]);
  assert.equal(mismatch.factors.mood, 0);
  assert.ok(Math.abs(result.score - mismatch.score - 0.3) < 1e-10);
});

test('existing interests and ratings still match renamed catalog categories', () => {
  const result = recommend([quest('a', { category: 'exploration' })], {
    history: [completed('older', 30, 5, 'nature')],
  });
  assert.equal(result.factors.interests, 1);
  assert.equal(result.factors.categoryRating, 1);
});

test('a fresh eligible quest wins over a recently completed stronger match', () => {
  const recent = quest('recent');
  const fresh = quest('fresh', { moodTags: ['calm'], category: 'creative' });
  assert.equal(recommend([recent, fresh], { history: [completed('recent', 14, 5)] }).quest, fresh);
  const fallback = recommend([recent], { history: [completed('recent', 14, 5)] });
  assert.equal(fallback.recentlyCompleted, true);
  assert.equal(fallback.factors.novelty, 0);
  assert.equal(recommend([recent], { history: [completed('recent', 15, 5)] }).factors.novelty, 0.5);
});

test('recent completions outside the rating sample still affect exclusion and novelty', () => {
  const options = { recentQuestIds: ['recent'] };
  const recent = quest('recent');
  const fresh = quest('fresh', { moodTags: ['calm'] });
  assert.equal(recommend([recent, fresh], options).quest, fresh);
  assert.equal(recommend([recent], options).factors.novelty, 0);
});

test('reroll avoids the previous quest, prefers fresh alternatives, and reports unavoidable repeats', () => {
  const previous = quest('previous');
  const recent = quest('recent');
  const fresh = quest('fresh', { moodTags: ['calm'] });
  const options = { previousQuestId: 'previous', history: [completed('recent', 1, 5)] };
  assert.equal(recommend([previous, recent, fresh], options).quest, fresh);
  const fallback = recommend([previous, recent], options);
  assert.equal(fallback.quest, recent);
  assert.equal(fallback.repeatedPrevious, false);
  assert.equal(fallback.recentlyCompleted, true);
  assert.equal(recommend([previous, quest('too-expensive', { estimatedCostInr: 101 })], options).repeatedPrevious, true);
});

test('weighted sampling uses score-proportional intervals and excludes low-ranked quests', () => {
  const best = quest('best');
  const next = quest('next', { difficulty: 'moderate' });
  const low = quest('low', { moodTags: ['calm'] });
  const pool = [low, next, best];
  assert.equal(recommend(pool, { random: () => 0.51 }).quest, best);
  assert.equal(recommend(pool, { random: () => 0.52 }).quest, next);
  assert.equal(recommend(pool, { random: () => 0.999999 }).quest, next);
});

test('the shortlist includes at most five deterministic ties and has a weight floor', () => {
  const ties = ['f', 'e', 'd', 'c', 'b', 'a'].map((id) => quest(id));
  assert.equal(recommend(ties).quest._id, 'a');
  assert.equal(recommend(ties, { random: () => 0.999999 }).quest._id, 'e');
  const zero = quest('zero', { moodTags: ['calm'], difficulty: 'challenging', category: 'food' });
  assert.equal(recommend([zero], { history: [completed('zero', 1, 1, 'food')], random: () => 0.999 }).score, 0);
  for (const value of [null, NaN, -0.1, 1]) {
    assert.throws(() => recommend(ties, { random: () => value }), RangeError);
  }
});

test('recommendation payload rejects malformed values, duplicate interests, and client-provided identity', () => {
  assert.equal(recommendationBody.safeParse(preferences).success, true);
  for (const update of [
    { mood: 'unknown' }, { availableMinutes: 0 }, { availableMinutes: '30' }, { maxBudgetInr: -1 },
    { maxBudgetInr: 0.5 }, { interests: ['nature', 'nature'] }, { interests: ['unknown'] },
    { company: 'either' }, { environment: 'either' }, { difficulty: 'expert' }, { userId: 'other' },
  ]) {
    assert.equal(recommendationBody.safeParse({ ...preferences, ...update }).success, false);
  }
});

test('recommendation payload accepts exact numeric boundaries and empty interests', () => {
  assert.equal(recommendationBody.safeParse({ ...preferences, availableMinutes: 1 }).success, true);
  assert.equal(recommendationBody.safeParse({ ...preferences, availableMinutes: 1440 }).success, true);
  assert.equal(recommendationBody.safeParse({ ...preferences, availableMinutes: 1441 }).success, false);
  assert.equal(recommendationBody.safeParse({ ...preferences, maxBudgetInr: 0 }).success, true);
  assert.equal(recommendationBody.safeParse({ ...preferences, maxBudgetInr: Number.MAX_SAFE_INTEGER }).success, true);
  assert.equal(recommendationBody.safeParse({ ...preferences, maxBudgetInr: Number.MAX_SAFE_INTEGER + 1 }).success, false);
  assert.equal(recommendationBody.safeParse({ ...preferences, interests: [] }).success, true);
});
