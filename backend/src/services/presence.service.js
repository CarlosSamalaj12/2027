/**
 * Registro ligero en memoria de presencia de jugadores en vivo.
 * Un invitado se considera activo/conectado si tiene un WebSocket abierto
 * o si tuvo actividad HTTP reciente dentro de ACTIVE_WINDOW_MS.
 */

export const ACTIVE_WINDOW_MS = 30_000;

const socketCounts = new Map();
const lastActiveAt = new Map();

export function markSocketConnected(playerId) {
  if (!playerId) return;
  socketCounts.set(playerId, (socketCounts.get(playerId) || 0) + 1);
  lastActiveAt.set(playerId, Date.now());
}

export function markSocketDisconnected(playerId) {
  if (!playerId) return;
  const current = socketCounts.get(playerId) || 0;
  if (current <= 1) {
    socketCounts.delete(playerId);
  } else {
    socketCounts.set(playerId, current - 1);
  }
}

export function markPlayerActive(playerId) {
  if (!playerId) return;
  lastActiveAt.set(playerId, Date.now());
}

export function clearPresenceForPlayer(playerId) {
  if (!playerId) return;
  socketCounts.delete(playerId);
  lastActiveAt.delete(playerId);
}

export function clearAllPresence() {
  socketCounts.clear();
  lastActiveAt.clear();
}

export function hasOpenSocket(playerId) {
  return (socketCounts.get(playerId) || 0) > 0;
}

export function isPlayerOnline(playerId, lastSeenIso = null) {
  if (!playerId) return false;
  if (hasOpenSocket(playerId)) return true;

  const now = Date.now();
  const memTs = lastActiveAt.get(playerId);
  if (memTs && now - memTs <= ACTIVE_WINDOW_MS) return true;

  if (lastSeenIso) {
    const dbTs = Date.parse(lastSeenIso);
    if (Number.isFinite(dbTs) && now - dbTs <= ACTIVE_WINDOW_MS) return true;
  }

  return false;
}
