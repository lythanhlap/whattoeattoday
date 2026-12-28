import { Router } from 'express';
import { turnController, capabilitiesController, eventController, realtimeController } from '../controllers/cookingAssistantController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { invalidTurn } from '../validators/cookingAssistantValidator.js';

export const cookingAssistantRoutes = Router();
export function turnParseError(error, _request, _response, next) {
  next(error.type === 'entity.parse.failed' || error.type === 'entity.too.large' ? invalidTurn() : error);
}
cookingAssistantRoutes.get('/capabilities', capabilitiesController);
cookingAssistantRoutes.post('/realtime', rateLimit({ scope: 'cooking-realtime', max: 3 }), requireAuth, realtimeController);
cookingAssistantRoutes.post('/turns', rateLimit({ scope: 'cooking-turns' }), turnController);
cookingAssistantRoutes.post('/events', rateLimit({ scope: 'cooking-events', max: 150 }), eventController);
