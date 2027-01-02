import express, { Router } from 'express';
import { analyzePantryImageController, pantryAnalysisCapabilitiesController } from '../controllers/pantryImageController.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { isPantryImageUnlimited, pantryImageEnabled } from '../services/pantryImageService.js';
import { MAX_PANTRY_IMAGE_BYTES, PantryImageError } from '../validators/pantryImageValidator.js';

export const pantryImageRoutes = Router();
const limitImageRequests = rateLimit({ scope: 'pantry-image', max: 5, windowMs: 10 * 60_000 });

function enforceImageRateLimit(request, response, next) {
  if (isPantryImageUnlimited()) return next();
  return limitImageRequests(request, response, next);
}

function noStore(_request, response, next) {
  response.set('Cache-Control', 'no-store');
  next();
}

function trackAnalysis(_request, response, next) {
  if (process.env.NODE_ENV !== 'test') {
    const started = performance.now();
    response.once('finish', () => {
      console.info(JSON.stringify({
        timestamp: new Date().toISOString(),
        module: 'pantry-image',
        status: response.statusCode,
        code: response.locals.pantryImageError,
        durationMs: Math.round(performance.now() - started),
      }));
    });
  }
  next();
}

function requireImage(request, _response, next) {
  if (!pantryImageEnabled()) {
    return next(new PantryImageError(503, 'PANTRY_IMAGE_DISABLED', 'Image analysis is disabled'));
  }
  if (request.headers['content-type']?.toLowerCase() !== 'image/jpeg'
    || (request.headers['content-encoding'] ?? 'identity').toLowerCase() !== 'identity') {
    return next(new PantryImageError(415, 'PANTRY_IMAGE_FORMAT', 'Expected an uncompressed JPEG request body'));
  }
  next();
}

pantryImageRoutes.get('/analysis-capabilities', noStore, pantryAnalysisCapabilitiesController);
pantryImageRoutes.post(
  '/analyze-image',
  noStore,
  trackAnalysis,
  enforceImageRateLimit,
  requireImage,
  express.raw({ type: 'image/jpeg', limit: MAX_PANTRY_IMAGE_BYTES, inflate: false }),
  analyzePantryImageController,
);

pantryImageRoutes.use((error, _request, response, next) => {
  void next;
  let failure = error;
  if (error.type === 'entity.too.large') {
    failure = new PantryImageError(413, 'PANTRY_IMAGE_TOO_LARGE', 'Image exceeds the upload limit');
  } else if (error.code === 'RATE_LIMITED') {
    failure = new PantryImageError(429, 'RATE_LIMITED', 'Too many requests', error.details);
  } else if (!(error instanceof PantryImageError)) {
    failure = error.status === 400
      ? new PantryImageError(400, 'PANTRY_IMAGE_INVALID', 'Invalid image request')
      : new PantryImageError(503, 'PANTRY_IMAGE_UNAVAILABLE', 'Image analysis is temporarily unavailable');
  }
  const { statusCode, code, message, details } = failure;
  response.locals.pantryImageError = code;
  if (details?.retryAfterSeconds) response.set('Retry-After', String(details.retryAfterSeconds));
  response.status(statusCode).json({ data: null, meta: {}, error: { code, message, ...(details && { details }) } });
});
