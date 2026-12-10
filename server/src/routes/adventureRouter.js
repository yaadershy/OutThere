import { Router } from 'express';
import {
  abandon, accept, complete, getOne, journal, list, progress, updateJournal,
} from '../controllers/adventureController.js';
import { validateBody, validateQuery } from '../middleware/requestValidation.js';
import {
  abandonAdventureBody, acceptAdventureBody, adventurePagination, completionBody, journalBody, journalPagination,
} from '../validation/adventures.js';

export function createAdventureRouter(requireAuthentication) {
  const router = Router();
  router.use(requireAuthentication);

  router.post('/', validateBody(acceptAdventureBody), accept);
  router.get('/active', validateQuery(adventurePagination), list(true));
  router.get('/history', validateQuery(adventurePagination), list(false));
  router.get('/journal', validateQuery(journalPagination), journal);
  router.get('/progress', progress);
  router.get('/:id', getOne);
  router.post('/:id/complete', validateBody(completionBody, { allowEmpty: true }), complete);
  router.post('/:id/abandon', validateBody(abandonAdventureBody, { allowEmpty: true }), abandon);
  router.patch('/:id/journal', validateBody(journalBody), updateJournal);

  return router;
}
