import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPassportProgress } from '../src/services/passportProgress.js';

const earnedAt = new Date('2026-12-01T12:00:00.000Z');
const row = (_id, completions, free = 0, firstCompletedAt = earnedAt) =>
  ({ _id, completions, free, xp: completions * 15, firstCompletedAt });

function achievement(rows, id) {
  return buildPassportProgress(rows).achievementProgress.find((item) => item.id === id);
}

test('new passports have zero totals, no stamps and eight locked achievements', () => {
  const passport = buildPassportProgress([]);
  assert.equal(passport.totalCompleted, 0);
  assert.equal(passport.totalXp, 0);
  assert.deepEqual(passport.stamps, []);
  assert.deepEqual(passport.achievements, []);
  assert.deepEqual(passport.categoryCounts, []);
  assert.equal(passport.achievementProgress.length, 8);
  assert.ok(passport.achievementProgress.every(({ current, earned }) => current === 0 && !earned));
});

test('category, first and twenty-adventure milestones unlock at their exact thresholds', () => {
  for (const [category, id, goal] of [
    ['exploration', 'first-adventure', 1],
    ['exploration', 'wanderer', 5],
    ['learning-and-curiosity', 'curious-mind', 5],
    ['creativity', 'creative-soul', 5],
    ['social-connection', 'social-spark', 5],
    ['mindfulness', 'adventurer', 20],
  ]) {
    const below = goal === 1 ? [] : [row(category, goal - 1)];
    assert.equal(achievement(below, id).earned, false, id);
    assert.equal(achievement([row(category, goal)], id).earned, true, id);
    assert.equal(achievement([row(category, goal + 1)], id).current, goal, id);
  }
});

test('free completion progress merges categories and ignores paid attempts', () => {
  const paid = row('food-and-culture', 20);
  const fourFree = row('creativity', 4, 4);
  assert.equal(achievement([paid, fourFree], 'zero-budget-hero').current, 4);
  assert.equal(achievement([paid, fourFree], 'zero-budget-hero').earned, false);
  assert.equal(achievement([paid, fourFree, row('kindness', 1, 1)], 'zero-budget-hero').earned, true);
});

test('distinct categories merge legacy aliases and stamps keep the earliest completion', () => {
  const later = new Date('2026-12-02T12:00:00.000Z');
  const four = [
    row('exploration', 2, 0, later), row('nature', 3, 3),
    row('creative', 1), row('social-connection', 1), row('mindfulness', 1),
  ];
  assert.equal(achievement(four, 'explorer').current, 4);
  assert.equal(achievement(four, 'wanderer').earned, true);
  const five = [...four, row('kindness', 1)];
  const passport = buildPassportProgress(five);
  assert.equal(passport.totalCompleted, 9);
  assert.equal(passport.totalXp, 135);
  assert.equal(passport.stamps.length, 5);
  assert.deepEqual(passport.stamps.find(({ category }) => category === 'exploration'), { category: 'exploration', earnedAt });
  assert.ok(passport.achievements.includes('explorer'));
  assert.deepEqual(buildPassportProgress(five), passport);
});
