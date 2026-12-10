import { generateRecommendation } from '../services/recommendationService.js';

export async function createRecommendation(request, response) {
  const recommendation = await generateRecommendation(request.user.id, request.validatedBody);
  response.json(recommendation);
}
