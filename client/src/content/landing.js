import {
  Binoculars, BookOpen, Compass, Footprints, HeartHandshake, Leaf, Palette, Soup, Sparkles, Users,
} from 'lucide-react';

export const categories = [
  { title: 'Exploration', icon: Compass, description: 'Take the long way home.', tone: 'green' },
  { title: 'Creativity', icon: Palette, description: 'Make something with what’s around you.', tone: 'clay' },
  { title: 'Social connection', icon: Users, description: 'Share a small adventure.', tone: 'gold' },
  { title: 'Mindfulness', icon: Leaf, description: 'Slow down and notice more.', tone: 'green' },
  { title: 'Food and culture', icon: Soup, description: 'Follow a flavour or a story.', tone: 'clay' },
  { title: 'Learning and curiosity', icon: Binoculars, description: 'Find an answer out in the world.', tone: 'gold' },
  { title: 'Fitness and movement', icon: Footprints, description: 'Move in a way that feels good.', tone: 'green' },
  { title: 'Kindness', icon: HeartHandshake, description: 'Make someone’s day a little brighter.', tone: 'clay' },
];

export const steps = [
  { title: 'Set the scene', icon: Compass, description: 'Tell us your mood, how much time you have, and what you’d like to spend.' },
  { title: 'Discover a side quest', icon: Sparkles, description: 'Get an idea that fits your day. Try a reroll if you feel like something different.' },
  { title: 'Go make a memory', icon: BookOpen, description: 'Head out, try something new, and write down what made it worth remembering.' },
];

export const sampleQuests = [
  {
    title: 'The Unfamiliar Turn',
    category: 'Exploration',
    image: '/images/unfamiliar-turn.webp',
    description: 'Take one new public turn on a familiar walk and notice what changes.',
    duration: 30,
    cost: 0,
    tone: 'green',
  },
  {
    title: 'The Five Frame Story',
    category: 'Creativity',
    image: '/images/five-frame-story.webp',
    description: 'Tell a tiny story with five photos of objects or public scenery.',
    duration: 45,
    cost: 0,
    tone: 'clay',
  },
  {
    title: 'The Mystery Café',
    category: 'Food and culture',
    image: '/images/mystery-cafe.webp',
    description: 'Order an unfamiliar tea or snack and jot down what surprised you.',
    duration: 60,
    cost: 200,
    tone: 'gold',
  },
];
