import { Schema, model } from 'mongoose';
import { categories, companyModes, difficulties, environments, moods } from './questOptions.js';

function hasDistinctValues(values) {
  return Array.isArray(values) && values.length > 0 && new Set(values).size === values.length;
}

const questSchema = new Schema({
  slug: { type: String, required: true, immutable: true, maxlength: 120, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  category: { type: String, required: true, enum: categories },
  moodTags: { type: [{ type: String, required: true, enum: moods }], required: true, validate: hasDistinctValues },
  estimatedDurationMinutes: { type: Number, required: true, min: 1, max: 1440, validate: Number.isInteger },
  estimatedCostInr: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  difficulty: { type: String, required: true, enum: difficulties, default: 'easy' },
  environment: { type: String, required: true, enum: environments },
  companyModes: {
    type: [{ type: String, required: true, enum: companyModes }],
    required: true,
    validate: hasDistinctValues,
  },
  xpReward: { type: Number, required: true, min: 1, max: 1000, validate: Number.isInteger },
  safetyNotes: { type: String, required: true, trim: true, maxlength: 1000 },
  active: { type: Boolean, required: true, default: true },
}, { timestamps: true });

questSchema.index({ slug: 1 }, { unique: true });
questSchema.index({ active: 1, estimatedDurationMinutes: 1, estimatedCostInr: 1 });

export const Quest = model('Quest', questSchema);
