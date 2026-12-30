import { ApiError } from '../utils/ApiError.js';

/**
 * Limitador en memoria por IP y prefijo. Los límites de invitados son amplios a propósito:
 * en el Wi-Fi del hotel muchos teléfonos comparten la misma IP pública.
 */
export function rateLimit({ windowMs = 60_000, max = 120, prefix = 'general', message } = {}) {
  const hits = new Map();

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const key = `${prefix}:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
    let entry = hits.get(key);

    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    // Limpieza oportunista para no crecer sin control.
    if (hits.size > 5000) {
      for (const [storedKey, stored] of hits) {
        if (now >= stored.resetAt) hits.delete(storedKey);
      }
    }

    if (entry.count > max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      next(
        new ApiError(
          429,
          'RATE_LIMITED',
          message || 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
        ),
      );
      return;
    }

    next();
  };
}
