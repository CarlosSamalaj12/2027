import { request } from '../../../services/api.js';

/**
 * Fallback HTTP para encajar una pieza cuando WebSocket no está disponible.
 * El backend valida y confirma con la misma transacción atómica.
 */
export function sendSnapHttp(token, { puzzleIndex, pieceIndex, reqId }) {
  return request('/api/game/snap', {
    method: 'POST',
    token,
    body: { puzzleIndex, pieceIndex, reqId },
  });
}

export function joinPuzzleRoomHttp(token) {
  return request('/api/game/join', {
    method: 'POST',
    token,
    body: {},
  });
}
