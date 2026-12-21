import { analyzePantryImage, pantryImageEnabled } from '../services/pantryImageService.js';
import { validatePantryImage } from '../validators/pantryImageValidator.js';

export function pantryAnalysisCapabilitiesController(_request, response) {
  response.json({ data: { enabled: pantryImageEnabled() }, meta: {}, error: null });
}

export async function analyzePantryImageController(request, response, next) {
  const abort = new AbortController();
  response.once('close', () => abort.abort());
  try {
    const items = await analyzePantryImage(validatePantryImage(request.body), abort.signal);
    if (!abort.signal.aborted) response.json({ data: { items }, meta: {}, error: null });
  } catch (error) {
    if (!abort.signal.aborted) next(error);
  }
}
