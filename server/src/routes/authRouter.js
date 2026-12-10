import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createAuthController } from '../controllers/authController.js';
import { validateBody } from '../middleware/requestValidation.js';
import { HttpError } from '../utils/HttpError.js';
import { loginBody, preferencesBody, registrationBody } from '../validation/auth.js';

function authenticationLimit() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(_request, _response, next) {
      next(new HttpError(429, 'RATE_LIMITED', 'Too many attempts. Try again later.'));
    },
  });
}

export function createAuthRouter(authentication) {
  const router = Router();
  const controller = createAuthController(authentication);
  router.post('/register', authenticationLimit(), validateBody(registrationBody), controller.register);
  router.post('/login', authenticationLimit(), validateBody(loginBody), controller.login);
  router.get('/me', authentication.requireAuthentication, controller.profile);
  router.patch('/preferences', authentication.requireAuthentication, validateBody(preferencesBody), controller.preferences);
  router.post('/logout', controller.logout);
  return router;
}
