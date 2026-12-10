import { Adventure } from './Adventure.js';
import { Quest } from './Quest.js';
import { User } from './User.js';
import { Session } from './Session.js';

export async function ensureModelIndexes() {
  await Promise.all([User, Quest, Adventure, Session].map((Model) => Model.createIndexes()));
}
