import { promoClickUrl } from '../../../services/api.js';

/**
 * URL de seguimiento: registra el clic en el backend y redirige al destino externo.
 */
export function buildPromoHref(linkId, playerId) {
  return promoClickUrl(linkId, playerId);
}
