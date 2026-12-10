import { canonicalCategory } from '../models/questOptions.js';

const milestones = [
  { id: 'first-adventure', title: 'First Step', description: 'Complete your first adventure.', goal: 1, measure: 'total' },
  { id: 'wanderer', title: 'Wanderer', description: 'Complete five exploration quests.', goal: 5, measure: 'exploration' },
  { id: 'curious-mind', title: 'Curious Mind', description: 'Complete five learning and curiosity quests.', goal: 5, measure: 'learning-and-curiosity' },
  { id: 'creative-soul', title: 'Creative Soul', description: 'Complete five creativity quests.', goal: 5, measure: 'creativity' },
  { id: 'social-spark', title: 'Social Spark', description: 'Complete five social connection quests.', goal: 5, measure: 'social-connection' },
  { id: 'zero-budget-hero', title: 'Zero Budget Hero', description: 'Complete five quests estimated to be free.', goal: 5, measure: 'free' },
  { id: 'explorer', title: 'Explorer', description: 'Complete quests in five different categories.', goal: 5, measure: 'variety' },
  { id: 'adventurer', title: 'Adventurer', description: 'Complete twenty adventures.', goal: 20, measure: 'total' },
];

export function buildPassportProgress(rows) {
  let totalCompleted = 0;
  let totalXp = 0;
  let free = 0;
  const summaries = new Map();

  for (const row of rows) {
    totalCompleted += row.completions;
    totalXp += row.xp;
    free += row.free;
    const category = canonicalCategory(row._id);
    const previous = summaries.get(category);
    summaries.set(category, {
      category,
      completions: (previous?.completions ?? 0) + row.completions,
      earnedAt: !previous || row.firstCompletedAt < previous.earnedAt ? row.firstCompletedAt : previous.earnedAt,
    });
  }

  const totals = new Map([
    ['total', totalCompleted], ['free', free], ['variety', summaries.size],
    ...[...summaries.values()].map(({ category, completions }) => [category, completions]),
  ]);
  const achievementProgress = milestones.map(({ measure, goal, ...milestone }) => {
    const current = Math.min(totals.get(measure) ?? 0, goal);
    return { ...milestone, current, goal, earned: current === goal };
  });

  const categories = [...summaries.values()].sort((left, right) => left.category.localeCompare(right.category));
  return {
    totalCompleted,
    totalXp,
    achievements: achievementProgress.filter(({ earned }) => earned).map(({ id }) => id),
    achievementProgress,
    stamps: categories.map(({ category, earnedAt }) => ({ category, earnedAt })),
    categoryCounts: categories.map(({ category, completions }) => ({ category, completions }))
      .sort((left, right) => right.completions - left.completions || left.category.localeCompare(right.category)),
  };
}
