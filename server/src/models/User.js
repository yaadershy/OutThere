import { Schema, model } from 'mongoose';
import { categories, companyModes, moods } from './questOptions.js';

const preferencesSchema = new Schema({
  mood: { type: String, enum: moods },
  availableMinutes: { type: Number, min: 1, max: 1440, validate: Number.isInteger },
  maxBudgetInr: { type: Number, min: 0, validate: Number.isSafeInteger },
  company: { type: String, enum: companyModes },
}, { _id: false });

function removePrivateFields(_document, value) {
  delete value.passwordHash;
  delete value.lastRecommendedQuest;
  return value;
}

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: {
    type: String, required: true, trim: true, lowercase: true,
    maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  passwordHash: { type: String, required: true, select: false, maxlength: 255 },
  interests: {
    type: [{ type: String, required: true, enum: categories }],
    validate: (values) => Array.isArray(values) && new Set(values).size === values.length,
  },
  preferences: { type: preferencesSchema, default: () => ({}) },
  lastRecommendedQuest: { type: Schema.Types.ObjectId, ref: 'Quest', select: false },
}, {
  timestamps: true,
  toJSON: { transform: removePrivateFields },
  toObject: { transform: removePrivateFields },
});

userSchema.index({ email: 1 }, { unique: true });

export const User = model('User', userSchema);
