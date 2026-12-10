import { Router } from 'express';
import { createRecommendation } from '../controllers/recommendationController.js';
import { validateBody } from '../middleware/requestValidation.js';
import { recommendationBody } from '../validation/recommendations.js';

export function createRecommendationRouter(requireAuthentication) {
  const router = Router();
  router.post(['/', '/reroll'], requireAuthentication, validateBody(recommendationBody), createRecommendation);
  return router;
}
