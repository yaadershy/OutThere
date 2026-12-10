import { Schema, model } from 'mongoose';
import { categories } from './questOptions.js';

export function isHttpUrl(value) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
}

const adventureSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  quest: { type: Schema.Types.ObjectId, ref: 'Quest', required: true, immutable: true },
  questCategory: { type: String, required: true, enum: categories, immutable: true },
  questCostInr: { type: Number, min: 0, validate: Number.isSafeInteger, immutable: true },
  promisedXp: { type: Number, required: true, min: 1, max: 1000, validate: Number.isInteger, immutable: true },
  status: { type: String, required: true, enum: ['accepted', 'completed', 'abandoned'], default: 'accepted' },
  acceptedAt: { type: Date, required: true, default: Date.now, immutable: true },
  completedAt: Date,
  experienceRating: { type: Number, min: 1, max: 5, validate: Number.isInteger },
  reflection: { type: String, trim: true, maxlength: 4000 },
  imageUrl: { type: String, trim: true, maxlength: 2048, validate: isHttpUrl },
  awardedXp: { type: Number, required: true, default: 0, min: 0, max: 1000, validate: Number.isInteger },
}, { timestamps: true, optimisticConcurrency: true });

adventureSchema.pre('validate', function validateLifecycle() {
  if (this.isNew && this.status !== 'accepted') {
    this.invalidate('status', 'An adventure must start as accepted.');
  }

  if (this.status === 'completed') {
    if (!this.completedAt || this.completedAt < this.acceptedAt) {
      this.invalidate('completedAt', 'Completion must be on or after acceptance.');
    }
    if (this.awardedXp !== this.promisedXp) {
      this.invalidate('awardedXp', 'Completion must award the XP promised at acceptance.');
    }
    return;
  }

  if (this.completedAt != null || this.awardedXp !== 0) {
    this.invalidate('awardedXp', 'Only completed adventures can have a completion date or award.');
  }
  if (this.experienceRating != null || this.reflection != null || this.imageUrl != null) {
    this.invalidate('reflection', 'Only completed adventures can have journal details.');
  }
});

adventureSchema.pre('save', function protectLifecycle() {
  if (!this.isNew && ['status', 'completedAt', 'awardedXp'].some((field) => this.isModified(field))) {
    throw new Error('Change adventure lifecycle fields through the adventure service.');
  }
});

adventureSchema.index({ user: 1, acceptedAt: -1, _id: -1 });
adventureSchema.index({ user: 1, status: 1, completedAt: -1, _id: -1 });
adventureSchema.index({ user: 1, quest: 1 }, {
  unique: true,
  partialFilterExpression: { status: 'accepted' },
});

export const Adventure = model('Adventure', adventureSchema);
