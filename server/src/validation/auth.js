import { z } from 'zod';
import { categories, companyModes, moods } from '../models/questOptions.js';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().max(72).refine((value) => Buffer.byteLength(value, 'utf8') <= 72);

export const registrationBody = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email,
  password: password.refine((value) => [...value].length >= 12),
});

export const loginBody = z.strictObject({ email, password: password.refine((value) => value.length > 0) });

export const preferencesBody = z.strictObject({
  interests: z.array(z.enum(categories)).max(categories.length)
    .refine((values) => new Set(values).size === values.length).optional(),
  preferences: z.strictObject({
    mood: z.enum(moods).nullable().optional(),
    availableMinutes: z.number().int().min(1).max(1440).nullable().optional(),
    maxBudgetInr: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable().optional(),
    company: z.enum(companyModes).nullable().optional(),
  }).refine((value) => Object.keys(value).length > 0).optional(),
}).refine((value) => Object.keys(value).length > 0);
