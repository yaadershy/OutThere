const legacyCategories = new Map([
  ['nature', 'exploration'],
  ['creative', 'creativity'],
  ['culture', 'learning-and-curiosity'],
  ['food', 'food-and-culture'],
  ['movement', 'fitness-and-movement'],
  ['social', 'social-connection'],
]);

export const catalogCategories = Object.freeze([
  'exploration', 'creativity', 'social-connection', 'mindfulness',
  'food-and-culture', 'learning-and-curiosity', 'fitness-and-movement', 'kindness',
]);

export const categories = Object.freeze([...catalogCategories, ...legacyCategories.keys()]);

export function canonicalCategory(category) {
  return legacyCategories.get(category) ?? category;
}
export const moods = Object.freeze(['curious', 'calm', 'energetic', 'adventurous', 'social']);
export const difficulties = Object.freeze(['easy', 'moderate', 'challenging']);
export const environments = Object.freeze(['indoor', 'outdoor']);
export const companyModes = Object.freeze(['solo', 'group']);
