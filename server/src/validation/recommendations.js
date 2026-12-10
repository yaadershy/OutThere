import { z } from 'zod';
import { categories, companyModes, difficulties, environments, moods } from '../models/questOptions.js';

export const recommendationBody = z.strictObject({
  mood: z.enum(moods),
  availableMinutes: z.number().int().min(1).max(1440),
  maxBudgetInr: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  interests: z.array(z.enum(categories)).max(categories.length)
    .refine((values) => new Set(values).size === values.length),
  environment: z.enum(environments),
  company: z.enum(companyModes),
  difficulty: z.enum(difficulties),
});
