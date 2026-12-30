import { getDb, withWriteTransaction } from '../config/database.js';
import * as playerModel from '../models/player.model.js';
import { badRequest, unauthorized } from '../utils/ApiError.js';
import { gameEvents } from '../utils/events.js';
import { markPlayerActive } from './presence.service.js';

export const MAX_PLAYERS_LIMIT = 200;

const GAME_TABLES = Object.freeze({
  puzzle: {
    table: 'config',
    updateEvent: 'config:updated',
    lbEvent: 'leaderboard:changed',
  },
  memory: {
    table: 'memory_config',
    updateEvent: 'memory:updated',
    lbEvent: 'memory:leaderboard:changed',
  },
  wordsearch: {
    table: 'wordsearch_config',
    updateEvent: 'wordsearch:updated',
    lbEvent: 'wordsearch:leaderboard:changed',
  },
});

function getGameMeta(game) {
  const meta = GAME_TABLES[game];
  if (!meta) throw badRequest('Sala de juego no válida.');
  return meta;
}

/**
 * Valida el límite de jugadores por ronda:
 * 0 = sin límite; entero 1..200 = cupo máximo exacto.
 */
export function parseMaxPlayers(raw) {
  if (raw === '' || raw === null || raw === undefined) return 0;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > MAX_PLAYERS_LIMIT) {
    throw badRequest(`El máximo de jugadores debe ser 0 (sin límite) o un entero entre 1 y ${MAX_PLAYERS_LIMIT}.`);
  }
  return num;
}

export async function getRoomSeatIds(game, exec = getDb()) {
  getGameMeta(game);
  const res = await exec.execute({
    sql: 'SELECT player_id FROM round_participants WHERE game = ?',
    args: [game],
  });
  return new Set(res.rows.map((r) => r.player_id));
}

export async function getRoomCapacity(game, maxPlayersRaw, { playerId = null, exec = getDb() } = {}) {
  const maxPlayers = Math.max(0, Number(maxPlayersRaw) || 0);
  const seatIds = await getRoomSeatIds(game, exec);
  const seatsUsed = seatIds.size;
  const isFull = maxPlayers > 0 && seatsUsed >= maxPlayers;
  const hasSeat = playerId ? seatIds.has(playerId) : false;
  return { maxPlayers, seatsUsed, isFull, hasSeat };
}

/**
 * Reserva un cupo atómico para el jugador en la ronda actual de `game`.
 * - Si ya tiene cupo en esta ronda, lo conserva (recargas/reconexiones nunca pierden lugar).
 * - Si `max_players === 0`, siempre se admite y se registra su presencia en la ronda.
 * - Si `max_players > 0` y ya se alcanzó el tope, devuelve `admitted: false, reason: 'room_full'`.
 */
export async function claimRoomSeat(game, playerId) {
  const meta = getGameMeta(game);

  const result = await withWriteTransaction(async (tx) => {
    const player = await playerModel.findById(playerId, tx);
    if (!player) throw unauthorized('Tu sesión expiró o no es válida. Vuelve a ingresar.');

    const cfgRes = await tx.execute(`SELECT max_players FROM ${meta.table} WHERE id = 1`);
    const maxPlayers = Math.max(0, Number(cfgRes.rows[0]?.max_players || 0));

    const existing = await tx.execute({
      sql: 'SELECT player_id FROM round_participants WHERE game = ? AND player_id = ?',
      args: [game, playerId],
    });
    const countRes = await tx.execute({
      sql: 'SELECT COUNT(*) AS total FROM round_participants WHERE game = ?',
      args: [game],
    });
    const currentUsed = Number(countRes.rows[0]?.total || 0);

    if (existing.rows.length > 0) {
      markPlayerActive(playerId);
      return {
        admitted: true,
        newlyJoined: false,
        reason: null,
        maxPlayers,
        seatsUsed: currentUsed,
        isFull: maxPlayers > 0 && currentUsed >= maxPlayers,
        hasSeat: true,
      };
    }

    if (maxPlayers > 0 && currentUsed >= maxPlayers) {
      return {
        admitted: false,
        newlyJoined: false,
        reason: 'room_full',
        maxPlayers,
        seatsUsed: currentUsed,
        isFull: true,
        hasSeat: false,
      };
    }

    const now = new Date().toISOString();
    await tx.execute({
      sql: 'INSERT OR IGNORE INTO round_participants (game, player_id, joined_at) VALUES (?, ?, ?)',
      args: [game, playerId, now],
    });
    markPlayerActive(playerId);

    const nextUsed = currentUsed + 1;
    return {
      admitted: true,
      newlyJoined: true,
      reason: null,
      maxPlayers,
      seatsUsed: nextUsed,
      isFull: maxPlayers > 0 && nextUsed >= maxPlayers,
      hasSeat: true,
    };
  });

  if (result.newlyJoined) {
    gameEvents.emit(meta.updateEvent);
    gameEvents.emit(meta.lbEvent, { immediate: true });
  }

  return result;
}

/**
 * Comprueba (y reclama si aún hay cupo) dentro de una transacción de jugada
 * que el jugador realmente tiene lugar en la ronda.
 */
export async function ensureSeatInTx(game, playerId, maxPlayersRaw, now, tx) {
  getGameMeta(game);
  const maxPlayers = Math.max(0, Number(maxPlayersRaw) || 0);

  const existing = await tx.execute({
    sql: 'SELECT player_id FROM round_participants WHERE game = ? AND player_id = ?',
    args: [game, playerId],
  });
  if (existing.rows.length > 0) return true;

  if (maxPlayers > 0) {
    const countRes = await tx.execute({
      sql: 'SELECT COUNT(*) AS total FROM round_participants WHERE game = ?',
      args: [game],
    });
    const used = Number(countRes.rows[0]?.total || 0);
    if (used >= maxPlayers) return false;
  }

  await tx.execute({
    sql: 'INSERT OR IGNORE INTO round_participants (game, player_id, joined_at) VALUES (?, ?, ?)',
    args: [game, playerId, now],
  });
  return true;
}

export async function clearRoomSeatsInTx(game, tx) {
  getGameMeta(game);
  await tx.execute({
    sql: 'DELETE FROM round_participants WHERE game = ?',
    args: [game],
  });
}

export async function clearAllRoomSeatsInTx(tx) {
  await tx.execute('DELETE FROM round_participants');
}

/**
 * Actualiza max_players de una sala en vivo sin reiniciar la ronda ni expulsar jugadores.
 */
export async function updateRoomMaxPlayers(game, rawMaxPlayers) {
  const meta = getGameMeta(game);
  const maxPlayers = parseMaxPlayers(rawMaxPlayers);
  const now = new Date().toISOString();

  await withWriteTransaction(async (tx) => {
    await tx.execute({
      sql: `UPDATE ${meta.table} SET max_players = ?, updated_at = ? WHERE id = 1`,
      args: [maxPlayers, now],
    });
  });

  gameEvents.emit(meta.updateEvent);
  gameEvents.emit(meta.lbEvent, { immediate: true });

  return getRoomCapacity(game, maxPlayers);
}
