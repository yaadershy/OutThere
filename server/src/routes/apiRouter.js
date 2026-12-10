import { Router } from 'express';
import { createHealthController } from '../controllers/healthController.js';
import { createAdventureRouter } from './adventureRouter.js';
import { createAuthRouter } from './authRouter.js';
import { createRecommendationRouter } from './recommendationRouter.js';

export function createApiRouter({ checkDatabase, authentication }) {
  const router = Router();
  router.get('/health', createHealthController(checkDatabase));
  if (authentication) {
    router.use('/auth', createAuthRouter(authentication));
    router.use('/adventures', createAdventureRouter(authentication.requireAuthentication));
    router.use('/recommendations', createRecommendationRouter(authentication.requireAuthentication));
  }
  return router;
}
