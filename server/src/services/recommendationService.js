import { Adventure } from '../models/Adventure.js';
import { Quest } from '../models/Quest.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/HttpError.js';
import { recentCompletionWindowMs, recommendationHistoryLimit, recommendQuest } from './recommendationEngine.js';

export async function generateRecommendation(userId, preferences, { random = Math.random, now = Date.now() } = {}) {
  const completed = { user: userId, status: 'completed' };
  const [catalog, acceptedQuestIds] = await Promise.all([
    Quest.find({
      active: true,
      estimatedDurationMinutes: { $lte: preferences.availableMinutes },
      estimatedCostInr: { $lte: preferences.maxBudgetInr },
      companyModes: preferences.company,
      environment: preferences.environment,
    })
      .select('slug title description category moodTags estimatedDurationMinutes estimatedCostInr difficulty environment companyModes xpReward safetyNotes active')
      .lean(),
    Adventure.distinct('quest', { user: userId, status: 'accepted' }),
  ]);
  const accepted = new Set(acceptedQuestIds.map(String));
  const quests = catalog.filter(({ _id }) => !accepted.has(String(_id)));
  if (quests.length === 0) return { quest: null, reason: 'NO_ELIGIBLE_QUESTS' };

  const [history, recentQuestIds] = await Promise.all([
    Adventure.find(completed)
      .sort({ completedAt: -1, _id: -1 })
      .limit(recommendationHistoryLimit)
      .select('quest questCategory completedAt experienceRating')
      .lean(),
    Adventure.distinct('quest', {
      ...completed, completedAt: { $gte: new Date(now - recentCompletionWindowMs) },
    }),
  ]);

  for (let attempt = 0; attempt < 5; attempt++) {
    const user = await User.findById(userId).select('lastRecommendedQuest').lean();
    if (!user) throw new HttpError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
    const previousQuestId = user.lastRecommendedQuest ?? null;
    const recommendation = recommendQuest({ quests, preferences, history, recentQuestIds, previousQuestId, random, now });
    if (!recommendation.quest) return recommendation;

    // Match the prior recommendation so a concurrent reroll uses the winner's updated state.
    const update = await User.updateOne(
      { _id: userId, lastRecommendedQuest: previousQuestId },
      { $set: { lastRecommendedQuest: recommendation.quest._id } },
      { timestamps: false },
    );
    if (update.matchedCount === 1) return recommendation;
  }

  throw new HttpError(409, 'RECOMMENDATION_CONFLICT', 'Another recommendation is in progress. Try again.');
}
