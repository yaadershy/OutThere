import { z } from 'zod';
import { isHttpUrl } from '../models/Adventure.js';
import { categories } from '../models/questOptions.js';

export const acceptAdventureBody = z.strictObject({ questId: z.string().regex(/^[a-f0-9]{24}$/i) });

export const completionBody = z.strictObject({
  experienceRating: z.number().int().min(1).max(5).optional(),
  reflection: z.string().trim().max(4000).optional(),
  imageUrl: z.string().trim().max(2048).refine(isHttpUrl).optional(),
});

export const journalBody = completionBody.extend({
  imageUrl: completionBody.shape.imageUrl.nullable(),
  experienceRating: completionBody.shape.experienceRating.nullable(),
}).refine((value) => Object.keys(value).length > 0);
export const abandonAdventureBody = z.strictObject({});

const decimalInteger = z.string().regex(/^[1-9]\d*$/).transform(Number);

export const adventurePagination = z.strictObject({
  page: decimalInteger.pipe(z.number().int().max(1_000_000)).default(1),
  limit: decimalInteger.pipe(z.number().int().max(100)).default(20),
});

export const journalPagination = adventurePagination.extend({ category: z.enum(categories).optional() });
