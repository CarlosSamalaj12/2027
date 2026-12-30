import { asyncHandler } from '../utils/asyncHandler.js';
import { unauthorized } from '../utils/ApiError.js';
import { authenticateToken } from '../services/game.service.js';
import { markPlayerActive } from '../services/presence.service.js';

function extractBearer(req) {
  const header = req.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1].trim() : null;
}

export const playerAuth = asyncHandler(async (req, res, next) => {
  const token = extractBearer(req);
  if (!token) throw unauthorized('Falta el token del jugador.');
  req.player = await authenticateToken(token);
  markPlayerActive(req.player.id);
  next();
});

/**
 * Autenticación opcional: si hay un Bearer válido, adjunta req.player; si no, continúa.
 */
export const optionalPlayerAuth = asyncHandler(async (req, res, next) => {
  const token = extractBearer(req);
  if (token) {
    try {
      req.player = await authenticateToken(token);
      markPlayerActive(req.player.id);
    } catch {
      req.player = null;
    }
  }
  next();
});
