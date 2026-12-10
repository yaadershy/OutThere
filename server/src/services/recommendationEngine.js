import { canonicalCategory, difficulties } from '../models/questOptions.js';

export const recommendationHistoryLimit = 100;
export const recentCompletionWindowMs = 14 * 24 * 60 * 60 * 1000;
const scoreWindow = 0.15;
const shortlistSize = 5;

const weights = {
  mood: 0.30,
  interests: 0.25,
  novelty: 0.20,
  categoryRating: 0.15,
  difficulty: 0.10,
};

function summarizeHistory(history, recentQuestIds, now) {
  const completed = new Set();
  const recent = new Set(recentQuestIds.map(String));
  const ratings = new Map();

  for (const adventure of history) {
    const questId = String(adventure.quest);
    completed.add(questId);
    if (new Date(adventure.completedAt).getTime() >= now - recentCompletionWindowMs) recent.add(questId);
    const rating = adventure.experienceRating;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) continue;
    const key = canonicalCategory(adventure.questCategory);
    const category = ratings.get(key) ?? { sum: 0, count: 0 };
    category.sum += (rating - 1) / 4;
    category.count += 1;
    ratings.set(key, category);
  }
  return { completed, recent, ratings };
}

function scoreQuest(quest, preferences, history, interests) {
  const questId = String(quest._id);
  const categoryKey = canonicalCategory(quest.category);
  const category = history.ratings.get(categoryKey);
  const difficultyDistance = Math.abs(
    difficulties.indexOf(quest.difficulty) - difficulties.indexOf(preferences.difficulty),
  );
  const factors = {
    mood: Number(quest.moodTags.includes(preferences.mood)),
    interests: interests.size === 0 ? 0.5 : Number(interests.has(categoryKey)),
    novelty: history.recent.has(questId) ? 0 : history.completed.has(questId) ? 0.5 : 1,
    categoryRating: category ? category.sum / category.count : 0.5,
    difficulty: 1 - difficultyDistance / (difficulties.length - 1),
  };
  const score = Object.entries(weights).reduce((total, [factor, weight]) => total + factors[factor] * weight, 0);
  return { quest, questId, score, factors };
}

function pickWeighted(shortlist, random) {
  const sample = random();
  if (typeof sample !== 'number' || !(sample >= 0 && sample < 1)) {
    throw new RangeError('Randomness must return a number in [0, 1).');
  }
  const selectionWeights = shortlist.map(({ score }) => Math.max(score, 0.01));
  let remaining = sample * selectionWeights.reduce((total, weight) => total + weight, 0);
  for (const [index, weight] of selectionWeights.entries()) {
    if (remaining < weight) return shortlist[index];
    remaining -= weight;
  }
  return shortlist.at(-1);
}

export function recommendQuest({
  quests, preferences, history = [], recentQuestIds = [], previousQuestId = null, now = Date.now(), random = Math.random,
}) {
  const eligible = quests.filter((quest) =>
    quest.active === true &&
    quest.estimatedDurationMinutes <= preferences.availableMinutes &&
    quest.estimatedCostInr <= preferences.maxBudgetInr &&
    quest.companyModes.includes(preferences.company) &&
    quest.environment === preferences.environment);
  if (eligible.length === 0) return { quest: null, reason: 'NO_ELIGIBLE_QUESTS' };

  const profile = summarizeHistory(history, recentQuestIds, now);
  const previous = previousQuestId == null ? null : String(previousQuestId);
  const otherQuests = eligible.filter((quest) => String(quest._id) !== previous);
  const nonRepeating = otherQuests.length ? otherQuests : eligible;
  const freshQuests = nonRepeating.filter((quest) => !profile.recent.has(String(quest._id)));
  const candidates = freshQuests.length ? freshQuests : nonRepeating;

  const interests = new Set(preferences.interests.map(canonicalCategory));
  const ranked = candidates.map((quest) => scoreQuest(quest, preferences, profile, interests));
  ranked.sort((left, right) => right.score - left.score || left.questId.localeCompare(right.questId));
  const shortlist = ranked.slice(0, shortlistSize).filter(({ score }) => ranked[0].score - score <= scoreWindow + 1e-12);
  const selected = pickWeighted(shortlist, random);

  return {
    quest: selected.quest,
    score: Number(selected.score.toFixed(4)),
    factors: selected.factors,
    repeatedPrevious: selected.questId === previous,
    recentlyCompleted: profile.recent.has(selected.questId),
  };
}
