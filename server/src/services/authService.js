import bcrypt from 'bcrypt';
import { User } from '../models/User.js';
import { HttpError } from '../utils/HttpError.js';

const workFactor = 12;
// A public bcrypt fixture keeps unknown-account comparisons at the same work factor.
const dummyHash = '$2b$12$DAL/bpQkIVecOiABL0xwm.AmMUr//Ovd3z9vkdVbzTb0HzP4jHa/q';

export function publicProfile(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    interests: user.interests,
    preferences: user.preferences ?? {},
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function registerUser({ name, email, password }) {
  try {
    const passwordHash = await bcrypt.hash(password, workFactor);
    return await User.create({ name, email, passwordHash });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      throw new HttpError(409, 'EMAIL_IN_USE', 'An account already uses that email.');
    }
    throw error;
  }
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const valid = await bcrypt.compare(password, user ? user.passwordHash : dummyHash);
  if (!user || !valid) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.');
  }
  return user;
}

export async function updatePreferences(userId, { interests, preferences = {} }) {
  const set = {};
  const unset = {};
  if (interests !== undefined) set.interests = interests;
  for (const [field, value] of Object.entries(preferences)) {
    if (value === null) unset[`preferences.${field}`] = 1;
    else set[`preferences.${field}`] = value;
  }

  const updates = {};
  if (Object.keys(set).length) updates.$set = set;
  if (Object.keys(unset).length) updates.$unset = unset;
  const user = await User.findByIdAndUpdate(userId, updates, { returnDocument: 'after', runValidators: true });
  if (!user) throw new HttpError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
  return user;
}
