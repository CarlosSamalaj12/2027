import { trackPromoClick } from '../services/config.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notFound, badRequest } from '../utils/ApiError.js';
import { parsePlayerId } from '../utils/validators.js';

export const redirectToPromoLink = asyncHandler(async (req, res) => {
  const { linkId } = req.params;
  if (typeof linkId !== 'string' || !/^[a-zA-Z0-9_-]{1,60}$/.test(linkId)) {
    throw badRequest('El identificador del enlace no es válido.');
  }

  const playerId = parsePlayerId(req.query.p);
  const url = await trackPromoClick(linkId, playerId);
  if (!url) throw notFound('El enlace promocional no existe.');

  res.setHeader('Cache-Control', 'no-store');
  res.redirect(302, url);
});
