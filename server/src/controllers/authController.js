import { loginUser, publicProfile, registerUser, updatePreferences } from '../services/authService.js';

export function createAuthController({ startSession, endSession }) {
  return {
    async register(request, response) {
      const user = await registerUser(request.validatedBody);
      await startSession(request, response, user);
      response.status(201).json({ user: publicProfile(user) });
    },
    async login(request, response) {
      const user = await loginUser(request.validatedBody);
      await startSession(request, response, user);
      response.json({ user: publicProfile(user) });
    },
    profile(request, response) {
      response.json({ user: publicProfile(request.user) });
    },
    async preferences(request, response) {
      const user = await updatePreferences(request.user.id, request.validatedBody);
      response.json({ user: publicProfile(user) });
    },
    async logout(request, response) {
      await endSession(request, response);
      response.status(204).end();
    },
  };
}
