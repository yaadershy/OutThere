export const interestOptions = [
  ['exploration', 'Exploration', 'nature'],
  ['creativity', 'Creativity', 'creative'],
  ['social-connection', 'Social connection', 'social'],
  ['mindfulness', 'Mindfulness'],
  ['food-and-culture', 'Food and culture', 'food'],
  ['learning-and-curiosity', 'Learning and curiosity', 'culture'],
  ['fitness-and-movement', 'Fitness and movement', 'movement'],
  ['kindness', 'Kindness'],
];

export function categoryLabel(category) {
  return interestOptions.find(([value, , legacy]) => value === category || (legacy && legacy === category))?.[1] ?? category;
}
