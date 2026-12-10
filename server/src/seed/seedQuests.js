import { Quest } from '../models/Quest.js';
import { canonicalCategory } from '../models/questOptions.js';
import { starterQuests } from './quests.js';

const legacyStarterCategories = {
  'neighborhood-nature-notes': 'nature',
  'one-object-three-sketches': 'creative',
  'market-fruit-pick': 'food',
  'indoor-texture-study': 'creative',
  'indoor-movement-break': 'movement',
  'neighborhood-shape-walk': 'culture',
};

export async function seedQuests() {
  const quests = starterQuests.map((entry) => new Quest(entry));
  if (new Set(quests.map(({ slug }) => slug)).size !== quests.length) {
    throw new Error('The seed catalog contains duplicate slugs.');
  }
  await Promise.all(quests.map((quest) => quest.validate()));
  await Quest.createIndexes();

  // Upgrade fields from the original starter set without replacing quest documents.
  await Quest.bulkWrite([
    ...Object.entries(legacyStarterCategories).map(([slug, category]) => ({
      updateOne: { filter: { slug, category }, update: { $set: { category: canonicalCategory(category) } } },
    })),
    {
      updateOne: {
        filter: { slug: 'indoor-movement-break', estimatedDurationMinutes: 10 },
        update: { $set: { estimatedDurationMinutes: 15 } },
      },
    },
  ]);

  const now = new Date();
  const operations = quests.map((quest) => {
    const { slug, ...fields } = quest.toObject();
    delete fields._id;
    return {
      updateOne: {
        filter: { slug },
        update: { $setOnInsert: { ...fields, createdAt: now, updatedAt: now } },
        upsert: true,
      },
    };
  });

  const result = await Quest.bulkWrite(operations, { timestamps: false });
  return { inserted: result.upsertedCount, existing: result.matchedCount };
}
