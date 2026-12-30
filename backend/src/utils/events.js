import { EventEmitter } from 'node:events';

/**
 * Bus interno de eventos. Desacopla servicios de la capa WebSocket.
 * Eventos: leaderboard:changed, game:finished, game:reset, config:updated.
 */
export const gameEvents = new EventEmitter();
gameEvents.setMaxListeners(20);
