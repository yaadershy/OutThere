import {
  abandonAdventure, acceptAdventure, completeAdventure, getAdventure, getAdventureProgress, listAdventures, listJournal, updateAdventureJournal,
} from '../services/adventureService.js';

export async function accept(request, response) {
  const adventure = await acceptAdventure({ userId: request.user.id, questId: request.validatedBody.questId });
  response.status(201).json({ adventure });
}

export async function getOne(request, response) {
  const adventure = await getAdventure({ userId: request.user.id, adventureId: request.params.id });
  response.json({ adventure });
}

export function list(active) {
  return async (request, response) => {
    const result = await listAdventures({ userId: request.user.id, active, ...request.validatedQuery });
    response.json(result);
  };
}

export async function complete(request, response) {
  const adventure = await completeAdventure({
    userId: request.user.id, adventureId: request.params.id, journal: request.validatedBody,
  });
  response.json({ adventure });
}

export async function journal(request, response) {
  response.json(await listJournal({ userId: request.user.id, ...request.validatedQuery }));
}

export async function progress(request, response) {
  response.json(await getAdventureProgress(request.user.id));
}

export async function abandon(request, response) {
  const adventure = await abandonAdventure({ userId: request.user.id, adventureId: request.params.id });
  response.json({ adventure });
}

export async function updateJournal(request, response) {
  const adventure = await updateAdventureJournal({
    userId: request.user.id, adventureId: request.params.id, journal: request.validatedBody,
  });
  response.json({ adventure });
}
