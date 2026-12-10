import assert from 'node:assert/strict';
import { test } from 'node:test';
import { disconnectDatabase } from '../src/config/database.js';
import { User } from '../src/models/User.js';
import { Quest } from '../src/models/Quest.js';
import { Adventure } from '../src/models/Adventure.js';
import {
  abandonAdventure, acceptAdventure, completeAdventure, getAdventureProgress,
} from '../src/services/adventureService.js';
import { starterQuests } from '../src/seed/quests.js';
import { seedQuests } from '../src/seed/seedQuests.js';
import { connectTestDatabase, integrationSkip } from '../test-support/database.js';

test('MongoDB enforces uniqueness, idempotency and lifecycle concurrency', {
  skip: integrationSkip,
}, async () => {
  await connectTestDatabase();
  try {
    assert.deepEqual(await seedQuests(), { inserted: starterQuests.length, existing: 0 });
    const quest = await Quest.findOne({ slug: starterQuests[0].slug });
    quest.title = 'Edited catalog title';
    await quest.save();
    assert.deepEqual(await seedQuests(), { inserted: 0, existing: starterQuests.length });
    const unchanged = await Quest.findById(quest.id);
    assert.equal(unchanged.title, quest.title);
    assert.equal(unchanged.updatedAt.getTime(), quest.updatedAt.getTime());
    assert.equal(await Quest.countDocuments(), starterQuests.length);

    const legacy = await Quest.findOneAndUpdate(
      { slug: 'indoor-movement-break' },
      { category: 'movement', estimatedDurationMinutes: 10, safetyNotes: 'Existing local safety guidance.' },
      { returnDocument: 'after' },
    );
    assert.deepEqual(await seedQuests(), { inserted: 0, existing: 100 });
    const upgraded = await Quest.findById(legacy.id);
    assert.equal(upgraded.category, 'fitness-and-movement');
    assert.equal(upgraded.estimatedDurationMinutes, 15);
    assert.equal(upgraded.safetyNotes, legacy.safetyNotes);

    const owner = await User.create({ name: 'Owner', email: 'owner@example.com', passwordHash: 'fixture' });
    const another = await User.create({ name: 'Another', email: 'another@example.com', passwordHash: 'fixture' });
    await assert.rejects(
      User.create({ name: 'Duplicate', email: ' OWNER@EXAMPLE.COM ', passwordHash: 'fixture' }),
      { code: 11000 },
    );
    assert.equal((await User.findById(owner.id)).passwordHash, undefined);

    const accept = { userId: owner.id, questId: quest.id };
    const attempts = await Promise.allSettled([acceptAdventure(accept), acceptAdventure(accept)]);
    const [accepted] = attempts.filter(({ status }) => status === 'fulfilled');
    assert.equal(attempts.filter(({ status }) => status === 'fulfilled').length, 1);
    assert.equal(attempts.find(({ status }) => status === 'rejected').reason.code, 'QUEST_ALREADY_ACCEPTED');
    const action = { userId: owner.id, adventureId: accepted.value.id };
    await assert.rejects(completeAdventure({ ...action, userId: another.id }), { status: 404 });
    await assert.rejects(completeAdventure({ ...action, journal: { imageUrl: 'file:///a' } }), { status: 400 });

    const promisedXp = quest.xpReward;
    const originalCategory = quest.category;
    quest.xpReward += 10;
    quest.category = 'creative';
    await quest.save();
    const [first, second] = await Promise.all([
      completeAdventure({ ...action, journal: { experienceRating: 5, reflection: 'First reflection' } }),
      completeAdventure({ ...action, journal: { experienceRating: 4, reflection: 'Second reflection' } }),
    ]);
    assert.equal(first.awardedXp, promisedXp);
    assert.equal(second.reflection, first.reflection);
    assert.equal(second.completedAt.getTime(), first.completedAt.getTime());
    await assert.rejects(abandonAdventure(action), { status: 409 });
    assert.equal(await Adventure.countDocuments({ user: owner.id, status: 'completed' }), 1);
    const { achievementProgress, ...progress } = await getAdventureProgress(owner.id);
    assert.equal(achievementProgress.find(({ id }) => id === 'zero-budget-hero').current, 1);
    assert.deepEqual(progress, {
      totalCompleted: 1,
      categoryCounts: [{ category: originalCategory, completions: 1 }],
      totalXp: promisedXp,
      achievements: ['first-adventure'],
      stamps: [{ category: originalCategory, earnedAt: first.completedAt }],
    });

    const replay = await acceptAdventure(accept);
    const replayAction = { ...action, adventureId: replay.id };
    const terminal = await Promise.allSettled([completeAdventure(replayAction), abandonAdventure(replayAction)]);
    assert.equal(terminal.filter(({ status }) => status === 'fulfilled').length, 1);
    assert.equal(terminal.find(({ status }) => status === 'rejected').reason.status, 409);

    const third = await acceptAdventure(accept);
    const abandoned = await abandonAdventure({ ...action, adventureId: third.id });
    assert.equal(abandoned.awardedXp, 0);
    await assert.rejects(completeAdventure({ ...action, adventureId: third.id }), { status: 409 });
  } finally {
    await disconnectDatabase();
  }
});
