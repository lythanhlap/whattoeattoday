import { Router } from 'express';
import { turnController, capabilitiesController, eventController, realtimeController } from '../controllers/cookingAssistantController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { env } from '../config/env.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { invalidTurn } from '../validators/cookingAssistantValidator.js';

export const cookingAssistantRoutes = Router();
export function turnParseError(error, _request, _response, next) {
  next(error.type === 'entity.parse.failed' || error.type === 'entity.too.large' ? invalidTurn() : error);
}
cookingAssistantRoutes.get('/capabilities', capabilitiesController);
cookingAssistantRoutes.post('/realtime', rateLimit({ max: 3 }), (req, res, next) => {
  // Guest preview is limited to a loopback test/development server.
  if (env.nodeEnv !== 'production' && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
    && req.get('origin') === env.corsOrigin) return next();
  return requireAuth(req, res, next);
}, realtimeController);
cookingAssistantRoutes.post('/turns', rateLimit(), turnController);
cookingAssistantRoutes.post('/events', rateLimit({ max: 150 }), eventController);
