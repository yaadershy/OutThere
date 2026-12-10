import mongoose from 'mongoose';
import { Adventure } from '../models/Adventure.js';
import { Quest } from '../models/Quest.js';
import { User } from '../models/User.js';
import { canonicalCategory, categories as questCategories } from '../models/questOptions.js';
import { HttpError } from '../utils/HttpError.js';
import { completionBody, journalBody } from '../validation/adventures.js';
import { buildPassportProgress } from './passportProgress.js';

function requireIds(...ids) {
  if (!ids.every((id) => mongoose.isObjectIdOrHexString(id))) {
    throw new HttpError(400, 'INVALID_ID', 'Use valid MongoDB document IDs.');
  }
}

export async function acceptAdventure({ userId, questId }) {
  requireIds(userId, questId);
  const [user, quest] = await Promise.all([
    User.exists({ _id: userId }),
    Quest.findOne({ _id: questId, active: true }).select('category xpReward estimatedCostInr').lean(),
  ]);
  if (!user || !quest) {
    throw new HttpError(404, 'USER_OR_QUEST_NOT_FOUND', 'The user or active quest was not found.');
  }

  try {
    return await Adventure.create({
      user: userId, quest: questId, questCategory: quest.category,
      questCostInr: quest.estimatedCostInr, promisedXp: quest.xpReward,
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.user && error.keyPattern?.quest) {
      throw new HttpError(409, 'QUEST_ALREADY_ACCEPTED', 'You already have an active adventure for this quest.');
    }
    throw error;
  }
}

async function finishAdventure({ userId, adventureId, status, journal }) {
  const ownerFilter = { _id: adventureId, user: userId };
  const adventure = await getAdventure({ userId, adventureId });
  if (adventure.status === status) return adventure;
  if (adventure.status !== 'accepted') {
    throw new HttpError(409, 'ADVENTURE_ALREADY_FINISHED', 'This adventure has already ended.');
  }

  const changes = status === 'completed'
    ? {
        ...journal,
        status,
        completedAt: new Date(Math.max(Date.now(), adventure.acceptedAt.getTime())),
        awardedXp: adventure.promisedXp,
      }
    : { status };

  const updated = await Adventure.findOneAndUpdate(
    { ...ownerFilter, status: 'accepted' },
    { $set: changes, $inc: { __v: 1 } },
    { returnDocument: 'after', runValidators: true },
  );
  if (updated) return updated;

  const current = await Adventure.findOne(ownerFilter);
  if (current?.status === status) return current;
  if (!current) throw new HttpError(404, 'ADVENTURE_NOT_FOUND', 'Adventure not found.');
  throw new HttpError(409, 'ADVENTURE_ALREADY_FINISHED', 'This adventure has already ended.');
}

export async function getAdventure({ userId, adventureId }) {
  requireIds(userId, adventureId);
  const adventure = await Adventure.findOne({ _id: adventureId, user: userId });
  if (!adventure) throw new HttpError(404, 'ADVENTURE_NOT_FOUND', 'Adventure not found.');
  return adventure;
}

export async function completeAdventure({ userId, adventureId, journal = {} }) {
  const parsed = completionBody.safeParse(journal);
  if (!parsed.success) throw new HttpError(400, 'INVALID_JOURNAL', 'Check the journal fields.');

  return finishAdventure({ userId, adventureId, status: 'completed', journal: parsed.data });
}

export function abandonAdventure({ userId, adventureId }) {
  return finishAdventure({ userId, adventureId, status: 'abandoned' });
}

export async function updateAdventureJournal({ userId, adventureId, journal }) {
  requireIds(userId, adventureId);
  const parsed = journalBody.safeParse(journal);
  if (!parsed.success) throw new HttpError(400, 'INVALID_JOURNAL', 'Check the journal fields.');

  const changes = { $set: {}, $unset: {}, $inc: { __v: 1 } };
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value === null) changes.$unset[key] = 1;
    else changes.$set[key] = value;
  }
  const adventure = await Adventure.findOneAndUpdate(
    { _id: adventureId, user: userId, status: 'completed' },
    changes,
    { returnDocument: 'after', runValidators: true },
  );
  if (adventure) return adventure;

  await getAdventure({ userId, adventureId });
  throw new HttpError(409, 'JOURNAL_REQUIRES_COMPLETION', 'Only completed adventures can have journal entries.');
}

export async function listAdventures({ userId, active, page, limit }) {
  requireIds(userId);
  const filter = { user: userId, status: active ? 'accepted' : { $in: ['completed', 'abandoned'] } };
  return paginateAdventures(filter, { acceptedAt: -1, _id: -1 }, page, limit);
}

export async function listJournal({ userId, category, page, limit }) {
  requireIds(userId);
  const filter = { user: userId, status: 'completed' };
  if (category) {
    const canonical = canonicalCategory(category);
    filter.questCategory = { $in: questCategories.filter((key) => canonicalCategory(key) === canonical) };
  }
  return paginateAdventures(filter, { completedAt: -1, _id: -1 }, page, limit);
}

async function paginateAdventures(filter, sort, page, limit) {
  const offset = (page - 1) * limit;
  const [{ rows, count }] = await Adventure.aggregate([
    { $match: { ...filter, user: new mongoose.Types.ObjectId(filter.user) } },
    { $sort: sort },
    { $facet: {
      rows: [
        { $skip: offset },
        { $limit: limit },
        { $lookup: {
          from: Quest.collection.name, localField: 'quest', foreignField: '_id', as: 'questDetails',
          pipeline: [{ $project: {
            slug: 1, title: 1, description: 1, category: 1, estimatedDurationMinutes: 1,
            estimatedCostInr: 1, difficulty: 1, environment: 1, companyModes: 1, safetyNotes: 1,
          } }],
        } },
        { $set: { questDetails: { $ifNull: [{ $first: '$questDetails' }, null] } } },
      ],
      count: [{ $count: 'total' }],
    } },
  ]);
  const total = count[0]?.total ?? 0;
  return {
    adventures: rows,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getAdventureProgress(userId) {
  requireIds(userId);
  const categories = await Adventure.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(userId), status: 'completed' } },
    { $group: {
      _id: '$questCategory',
      completions: { $sum: 1 },
      xp: { $sum: '$awardedXp' },
      firstCompletedAt: { $min: '$completedAt' },
      free: { $sum: { $cond: [{ $eq: ['$questCostInr', 0] }, 1, 0] } },
    } },
  ]);

  return buildPassportProgress(categories);
}
