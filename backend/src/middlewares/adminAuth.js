import { env } from '../config/env.js';
import { ApiError, unauthorized } from '../utils/ApiError.js';
import { safeEqual } from '../utils/crypto.js';

/**
 * El panel envía la clave en x-admin-key. Se compara en tiempo constante.
 */
export function adminAuth(req, res, next) {
  if (!env.adminKey) {
    return next(new ApiError(503, 'ADMIN_DISABLED', 'El acceso de anfitrión no está configurado.'));
  }

  const provided = req.get('x-admin-key');
  if (!provided || !safeEqual(provided, env.adminKey)) {
    return next(unauthorized('Clave de anfitrión incorrecta.'));
  }
  return next();
}
