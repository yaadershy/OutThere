import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Types } from 'mongoose';
import { User } from '../src/models/User.js';
import { Quest } from '../src/models/Quest.js';
import { Adventure } from '../src/models/Adventure.js';
import { starterQuests } from '../src/seed/quests.js';
import { catalogCategories, difficulties, moods } from '../src/models/questOptions.js';

test('user normalizes email and excludes password hashes from serialization', async () => {
  const user = new User({ name: '  Demo User  ', email: ' Demo@Example.com ', passwordHash: 'test-fixture' });
  await user.validate();
  assert.equal(user.name, 'Demo User');
  assert.equal(user.email, 'demo@example.com');
  assert.deepEqual(user.interests, []);
  assert.equal(user.toJSON().passwordHash, undefined);
  assert.equal(user.toObject().passwordHash, undefined);
  user.preferences.availableMinutes = 0;
  user.interests = ['food', 'food'];
  await assert.rejects(user.validate(), (error) => error.errors.interests && !!error.errors['preferences.availableMinutes']);
});

test('catalog fixtures validate and quest rejects invalid filters and rewards', async () => {
  await Promise.all(starterQuests.map((quest) => new Quest(quest).validate()));
  const quest = new Quest({
    ...starterQuests[0],
    moodTags: [],
    estimatedDurationMinutes: 0,
    estimatedCostInr: 0.5,
    companyModes: ['solo', 'solo'],
    xpReward: -1,
  });
  await assert.rejects(quest.validate(), (error) =>
    ['moodTags', 'estimatedDurationMinutes', 'estimatedCostInr', 'companyModes', 'xpReward']
      .every((field) => error.errors[field]));
});

test('curated library has 100 unique schema-valid quests with balanced categories and varied constraints', async () => {
  assert.equal(starterQuests.length, 100);
  assert.equal(new Set(starterQuests.map(({ slug }) => slug)).size, 100);
  assert.equal(new Set(starterQuests.map(({ title }) => title)).size, 100);
  assert.deepEqual(new Set(starterQuests.map(({ category }) => category)), new Set(catalogCategories));
  await Promise.all(starterQuests.map((quest) => new Quest(quest).validate()));

  for (const category of catalogCategories) {
    const entries = starterQuests.filter((quest) => quest.category === category);
    assert.ok(entries.length === 12 || entries.length === 13);
    assert.deepEqual(new Set(entries.map(({ environment }) => environment)), new Set(['indoor', 'outdoor']));
    assert.deepEqual(new Set(entries.flatMap(({ companyModes }) => companyModes)), new Set(['solo', 'group']));
  }
  assert.deepEqual(new Set(starterQuests.flatMap(({ moodTags }) => moodTags)), new Set(moods));
  assert.deepEqual(new Set(starterQuests.map(({ difficulty }) => difficulty)), new Set(difficulties));
  const durations = starterQuests.map(({ estimatedDurationMinutes }) => estimatedDurationMinutes);
  assert.equal(Math.min(...durations), 15);
  assert.equal(Math.max(...durations), 120);
  assert.ok(starterQuests.some(({ estimatedCostInr }) => estimatedCostInr === 0));
  assert.ok(starterQuests.some(({ estimatedCostInr }) => estimatedCostInr > 0));
  assert.ok(starterQuests.every(({ estimatedCostInr }) => estimatedCostInr <= 250));
});

test('adventures start accepted with zero XP and reject inconsistent lifecycle fields', async () => {
  const adventure = new Adventure({
    user: new Types.ObjectId(), quest: new Types.ObjectId(), questCategory: 'nature', promisedXp: 20,
  });
  await adventure.validate();
  assert.equal(adventure.status, 'accepted');
  assert.equal(adventure.awardedXp, 0);
  adventure.status = 'completed';
  adventure.imageUrl = 'file:///example.png';
  await assert.rejects(adventure.validate(), (error) =>
    ['status', 'completedAt', 'awardedXp', 'imageUrl'].every((field) => error.errors[field]));
});
