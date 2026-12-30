import { getDb, withWriteTransaction } from '../config/database.js';
import { getConfig, updateConfig } from '../models/config.model.js';
import * as playerModel from '../models/player.model.js';
import * as progressModel from '../models/progress.model.js';
import * as puzzleModel from '../models/puzzle.model.js';
import * as promoClickModel from '../models/promoClick.model.js';
import { ApiError, badRequest, conflict, unauthorized } from '../utils/ApiError.js';
import { createId, generateToken, hashToken } from '../utils/crypto.js';
import { gameEvents } from '../utils/events.js';
import { displayName, publicPlayer } from '../utils/names.js';
import {
  buildPublicBranding,
  buildPublicPromo,
  getConfigOrThrow,
  resolveRoundState,
} from './config.service.js';
import {
  clearAllPresence,
  clearPresenceForPlayer,
  isPlayerOnline,
  markPlayerActive,
} from './presence.service.js';
import {
  claimRoomSeat,
  clearRoomSeatsInTx,
  ensureSeatInTx,
  getRoomCapacity,
  updateRoomMaxPlayers,
} from './seat.service.js';

export const LEADERBOARD_TOP = 10;
export const COUNTDOWN_SECONDS = 5;

let countdownTimer = null;

function cancelCountdownTimer() {
  if (countdownTimer) {
    clearTimeout(countdownTimer);
    countdownTimer = null;
  }
}

function parsePlacedPieces(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw || '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const unique = new Set();
  for (const value of parsed) {
    if (Number.isInteger(value) && value >= 0) unique.add(value);
  }
  return [...unique].sort((a, b) => a - b);
}

function serializeProgress(row) {
  if (!row) return { puzzleIndex: 0, placedPieces: [], updatedAt: null };
  return {
    puzzleIndex: Number(row.puzzle_index || 0),
    placedPieces: parsePlacedPieces(row.placed_pieces),
    updatedAt: row.updated_at || null,
  };
}

function publicPuzzle(row) {
  return {
    id: row.id,
    title: row.title,
    imageUrl: row.image_url,
    width: Number(row.width),
    height: Number(row.height),
    cols: Number(row.cols),
    rows: Number(row.rows),
    pieceCount: Number(row.piece_count),
    order: Number(row.position),
  };
}

function clampLimit(limit, fallback = LEADERBOARD_TOP) {
  const parsed = Number(limit);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, 100);
}

/**
 * Estado público consumido por invitados, TV y panel admin.
 * No incluye tokens, claves de storage ni contadores internos de clics.
 */
export async function getPublicGameState({ playerId = null } = {}) {
  const config = await getConfigOrThrow();
  const [puzzles, seat] = await Promise.all([
    puzzleModel.listPuzzles(),
    getRoomCapacity('puzzle', config.max_players, { playerId }),
  ]);
  const publicPuzzles = puzzles.map(publicPuzzle);
  const targetPuzzles = Number(config.target_puzzles || 0);
  const isReady =
    publicPuzzles.length > 0 && targetPuzzles >= 1 && targetPuzzles <= publicPuzzles.length;

  let winner = null;
  if (config.winner_player_id) {
    const winnerRow = await playerModel.findById(config.winner_player_id);
    if (winnerRow) {
      winner = {
        playerId: winnerRow.id,
        displayName: displayName(winnerRow.nombre, winnerRow.apellido),
        wonAt: config.won_at || null,
      };
    }
  }

  return {
    revision: Number(config.game_revision || 1),
    isReady,
    targetPuzzles,
    totalPuzzles: publicPuzzles.length,
    puzzles: publicPuzzles,
    branding: buildPublicBranding(config),
    promo: buildPublicPromo(config),
    winner,
    round: resolveRoundState(config),
    maxPlayers: seat.maxPlayers,
    seatsUsed: seat.seatsUsed,
    isFull: seat.isFull,
    hasSeat: seat.hasSeat,
  };
}

/**
 * Ordena a todos los jugadores registrados por avance. El ganador oficial siempre va primero.
 */
async function computeLeaderboardData(exec = getDb()) {
  const config = await getConfig(exec);
  const puzzles = await puzzleModel.listPuzzles(exec);
  const rows = await playerModel.listWithProgress(exec);
  const target = Math.max(0, Number(config?.target_puzzles || 0));
  const winnerId = config?.winner_player_id || null;
  const round = resolveRoundState(config);

  const rawEntries = rows.map((row) => {
    const playerId = row.id;
    const isWinner = Boolean(winnerId && winnerId === playerId);
    const completedFromDb = Math.max(0, Number(row.puzzle_index || 0));
    const placed = parsePlacedPieces(row.placed_pieces);
    const online = isPlayerOnline(playerId, row.last_seen_at);

    let completedPuzzles = 0;
    let piecesInCurrent = 0;
    let currentPuzzlePieces = 0;
    let finished = false;
    let percentRaw = 0;

    if (target > 0) {
      if (isWinner || completedFromDb >= target) {
        completedPuzzles = target;
        finished = true;
        percentRaw = 100;
      } else {
        completedPuzzles = completedFromDb;
        const currentPuzzle = puzzles[completedPuzzles] || null;
        currentPuzzlePieces = currentPuzzle ? Number(currentPuzzle.piece_count || 0) : 0;
        piecesInCurrent = currentPuzzlePieces > 0 ? Math.min(placed.length, currentPuzzlePieces) : 0;
        const fraction = currentPuzzlePieces > 0 ? piecesInCurrent / currentPuzzlePieces : 0;
        percentRaw = Math.min(100, Math.max(0, ((completedPuzzles + fraction) / target) * 100));
      }
    }

    const hasProgress = finished || completedPuzzles > 0 || piecesInCurrent > 0;
    const updatedAt = row.progress_updated_at || row.created_at;
    return {
      playerId,
      displayName: displayName(row.nombre, row.apellido),
      completedPuzzles,
      piecesInCurrent,
      currentPuzzlePieces,
      percent: Math.round(percentRaw),
      percentRaw,
      isWinner,
      finished,
      online,
      hasProgress,
      updatedAt,
      updatedMs: Date.parse(updatedAt) || 0,
      createdMs: Date.parse(row.created_at) || 0,
    };
  });

  rawEntries.sort((a, b) => {
    if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
    if (a.completedPuzzles !== b.completedPuzzles) return b.completedPuzzles - a.completedPuzzles;
    if (a.percentRaw !== b.percentRaw) return b.percentRaw - a.percentRaw;
    if (a.online !== b.online) return a.online ? -1 : 1;
    if (a.updatedMs !== b.updatedMs) return a.updatedMs - b.updatedMs;
    if (a.createdMs !== b.createdMs) return a.createdMs - b.createdMs;
    return a.playerId.localeCompare(b.playerId);
  });

  const allEntries = rawEntries.map((entry, index) => {
    const { percentRaw, updatedMs, createdMs, hasProgress, ...rest } = entry;
    void percentRaw;
    void updatedMs;
    void createdMs;
    void hasProgress;
    return { rank: index + 1, ...rest };
  });

  // En sala de espera: solo los conectados en vivo.
  // En partida / cuenta regresiva / con ganador: conectados + cualquiera con avance en esta ronda.
  const visibleRaw = rawEntries.filter((entry) => {
    if (round.status === 'waiting' && !winnerId) {
      return entry.online;
    }
    return entry.online || entry.hasProgress || entry.isWinner;
  });

  const entries = visibleRaw.map((entry, index) => {
    const { percentRaw, updatedMs, createdMs, hasProgress, ...rest } = entry;
    void percentRaw;
    void updatedMs;
    void createdMs;
    void hasProgress;
    return { rank: index + 1, ...rest };
  });

  const byPlayerId = new Map(allEntries.map((entry) => [entry.playerId, entry]));
  for (const entry of entries) byPlayerId.set(entry.playerId, entry);

  const winnerEntry = winnerId ? byPlayerId.get(winnerId) || null : null;
  const winner = winnerEntry
    ? {
        playerId: winnerEntry.playerId,
        displayName: winnerEntry.displayName,
        wonAt: config?.won_at || null,
      }
    : null;

  const onlineCount = rawEntries.filter((entry) => entry.online).length;

  return {
    config,
    puzzles,
    round,
    entries,
    allEntries,
    byPlayerId,
    winner,
    target,
    totalPlayers: entries.length,
    onlineCount,
    registeredCount: allEntries.length,
    finishedCount: entries.filter((entry) => entry.finished).length,
    revision: Number(config?.game_revision || 1),
  };
}

function buildSnapshotFromData(data, { limit = LEADERBOARD_TOP, playerId = null } = {}) {
  const top = data.entries.slice(0, clampLimit(limit));
  const you = playerId ? data.byPlayerId.get(playerId) || null : null;
  return {
    top,
    you,
    totalPlayers: data.totalPlayers,
    onlineCount: data.onlineCount,
    registeredCount: data.registeredCount,
    finishedCount: data.finishedCount,
    winner: data.winner,
    revision: data.revision,
    generatedAt: new Date().toISOString(),
  };
}

export async function getLeaderboardSnapshot({ limit = LEADERBOARD_TOP, playerId = null } = {}) {
  const data = await computeLeaderboardData();
  return buildSnapshotFromData(data, { limit, playerId });
}

/**
 * Una sola lectura de DB para todos los sockets. El `you` se añade por jugador en realtime.
 */
export async function getBroadcastLeaderboard(limit = LEADERBOARD_TOP) {
  const data = await computeLeaderboardData();
  return {
    top: data.entries.slice(0, clampLimit(limit)),
    byPlayerId: data.byPlayerId,
    totalPlayers: data.totalPlayers,
    onlineCount: data.onlineCount,
    registeredCount: data.registeredCount,
    finishedCount: data.finishedCount,
    winner: data.winner,
    revision: data.revision,
    generatedAt: new Date().toISOString(),
  };
}

export async function authenticateToken(token) {
  if (typeof token !== 'string' || token.length < 20) {
    throw unauthorized('Token de jugador ausente o no válido.');
  }
  const player = await playerModel.findByTokenHash(hashToken(token));
  if (!player) throw unauthorized('Tu sesión expiró o no es válida. Vuelve a ingresar.');
  return player;
}

export async function registerPlayer({ nombre, apellido }) {
  const id = createId();
  const token = generateToken();
  const now = new Date().toISOString();

  await withWriteTransaction(async (tx) => {
    await playerModel.createPlayer(
      {
        id,
        nombre,
        apellido,
        tokenHash: hashToken(token),
        now,
      },
      tx,
    );
    await progressModel.ensureProgress(id, now, tx);
  });
  markPlayerActive(id);

  const session = await buildSession(id);
  gameEvents.emit('leaderboard:changed', { immediate: true });
  gameEvents.emit('memory:leaderboard:changed', { immediate: true });
  gameEvents.emit('wordsearch:leaderboard:changed', { immediate: true });
  return { token, session };
}

export async function buildSession(playerId) {
  const playerRow = await playerModel.findById(playerId);
  if (!playerRow) throw unauthorized('Jugador no encontrado.');

  const progressRow = await progressModel.getProgress(playerId);
  const game = await getPublicGameState({ playerId });
  const snapshot = await getLeaderboardSnapshot({ playerId });

  return {
    role: 'player',
    player: publicPlayer(playerRow),
    progress: serializeProgress(progressRow),
    game,
    leaderboard: snapshot,
  };
}

export async function joinPuzzleRoom(playerId) {
  const seat = await claimRoomSeat('puzzle', playerId);
  const session = await buildSession(playerId);
  return { seat, session };
}

export async function updatePuzzleMaxPlayers(rawMaxPlayers) {
  return updateRoomMaxPlayers('puzzle', rawMaxPlayers);
}

export async function buildViewerSession() {
  const game = await getPublicGameState();
  const snapshot = await getLeaderboardSnapshot();
  return {
    role: 'viewer',
    player: null,
    progress: null,
    game,
    leaderboard: snapshot,
  };
}

function rejectResult(reason, { pieceIndex, requestedPuzzleIndex, progress }) {
  return {
    ok: false,
    reason,
    pieceIndex,
    requestedPuzzleIndex,
    progress,
    puzzleCompleted: false,
    gameCompleted: false,
    newWinner: false,
    winner: null,
  };
}

async function clearGameInTransaction(tx) {
  const now = new Date().toISOString();
  await progressModel.resetAllProgress(tx);
  await clearRoomSeatsInTx('puzzle', tx);
  await tx.execute({
    sql: `UPDATE config
          SET winner_player_id = NULL,
              won_at = NULL,
              round_status = 'waiting',
              round_starts_at = NULL,
              game_revision = game_revision + 1,
              updated_at = ?
          WHERE id = 1`,
    args: [now],
  });
}

/**
 * Reinicia avance y ganador y regresa a todos a la sala de espera.
 * Conserva jugadores, configuración e imágenes.
 */
export async function resetGame({ broadcast = true } = {}) {
  cancelCountdownTimer();
  await withWriteTransaction(async (tx) => {
    await clearGameInTransaction(tx);
  });

  if (broadcast) gameEvents.emit('game:reset');
}

/**
 * Inicia la cuenta regresiva de 5 segundos y luego abre la partida automáticamente.
 */
export async function startRound({ countdownSeconds = COUNTDOWN_SECONDS } = {}) {
  const game = await getPublicGameState();
  if (!game.isReady) {
    throw conflict('Configura al menos una obra y una meta válida antes de iniciar la partida.', 'GAME_NOT_READY');
  }

  cancelCountdownTimer();
  const safeSeconds = Math.max(1, Math.min(30, Number(countdownSeconds) || COUNTDOWN_SECONDS));
  const now = new Date();
  const startsAtIso = new Date(now.getTime() + safeSeconds * 1000).toISOString();
  const hadWinner = Boolean(game.winner);

  await withWriteTransaction(async (tx) => {
    if (hadWinner) {
      await progressModel.resetAllProgress(tx);
      await clearRoomSeatsInTx('puzzle', tx);
      await tx.execute({
        sql: `UPDATE config
              SET winner_player_id = NULL,
                  won_at = NULL,
                  round_status = 'countdown',
                  round_starts_at = ?,
                  game_revision = game_revision + 1,
                  updated_at = ?
              WHERE id = 1`,
        args: [startsAtIso, now.toISOString()],
      });
    } else {
      await tx.execute({
        sql: `UPDATE config
              SET round_status = 'countdown',
                  round_starts_at = ?,
                  updated_at = ?
              WHERE id = 1`,
        args: [startsAtIso, now.toISOString()],
      });
    }
  });

  if (hadWinner) {
    gameEvents.emit('game:reset');
  } else {
    gameEvents.emit('config:updated');
    gameEvents.emit('leaderboard:changed', { immediate: true });
  }

  countdownTimer = setTimeout(async () => {
    countdownTimer = null;
    try {
      const current = await getConfig();
      if (current?.round_status === 'countdown' && current?.round_starts_at === startsAtIso) {
        await updateConfig({ roundStatus: 'playing', roundStartsAt: startsAtIso });
        gameEvents.emit('config:updated');
        gameEvents.emit('leaderboard:changed', { immediate: true });
      }
    } catch (error) {
      console.error('[game] Error al activar la partida tras la cuenta regresiva:', error.message);
    }
  }, safeSeconds * 1000 + 60);
  countdownTimer.unref?.();

  return {
    round: {
      status: 'countdown',
      startsAt: startsAtIso,
      remainingMs: safeSeconds * 1000,
      serverNow: now.toISOString(),
    },
  };
}

/**
 * Elimina jugadores desconectados/inactivos y deja únicamente a los activos en sala.
 */
export async function cleanupInactivePlayers() {
  const config = await getConfigOrThrow();
  const rows = await playerModel.listWithProgress();
  const winnerId = config.winner_player_id || null;

  const inactiveIds = rows
    .filter((row) => row.id !== winnerId && !isPlayerOnline(row.id, row.last_seen_at))
    .map((row) => row.id);

  let removed = 0;
  if (inactiveIds.length > 0) {
    removed = await withWriteTransaction((tx) => playerModel.deletePlayersByIds(inactiveIds, tx));
    for (const id of inactiveIds) clearPresenceForPlayer(id);
    gameEvents.emit('config:updated');
    gameEvents.emit('leaderboard:changed', { immediate: true });
    gameEvents.emit('memory:leaderboard:changed', { immediate: true });
    gameEvents.emit('wordsearch:leaderboard:changed', { immediate: true });
  }

  return { removed, remaining: rows.length - removed };
}

/**
 * Vacía todos los jugadores registrados, reinicia el juego a sala de espera
 * y cierra las sesiones activas para forzar registro nuevo.
 */
export async function clearAllPlayers() {
  cancelCountdownTimer();
  const removed = await withWriteTransaction(async (tx) => {
    const count = await playerModel.deleteAllPlayers(tx);
    const now = new Date().toISOString();
    await tx.execute({
      sql: `UPDATE config
            SET winner_player_id = NULL,
                won_at = NULL,
                round_status = 'waiting',
                round_starts_at = NULL,
                game_revision = game_revision + 1,
                updated_at = ?
            WHERE id = 1`,
      args: [now],
    });
    await tx.execute({
      sql: `UPDATE memory_config
            SET winner_player_id = NULL,
                won_at = NULL,
                round_status = 'waiting',
                round_starts_at = NULL,
                game_revision = game_revision + 1,
                updated_at = ?
            WHERE id = 1`,
      args: [now],
    });
    await tx.execute({
      sql: `UPDATE wordsearch_config
            SET winner_player_id = NULL,
                won_at = NULL,
                round_status = 'waiting',
                round_starts_at = NULL,
                game_revision = game_revision + 1,
                updated_at = ?
            WHERE id = 1`,
      args: [now],
    });
    return count;
  });

  clearAllPresence();
  gameEvents.emit('players:cleared');
  gameEvents.emit('game:reset');
  gameEvents.emit('memory:reset');
  gameEvents.emit('wordsearch:reset');
  return { removed };
}

/**
 * Cambia la meta y reinicia el avance en una sola transacción.
 * Así nadie puede ganar con la meta anterior mientras se actualiza.
 */
export async function updateTargetPuzzles(targetPuzzles) {
  const config = await getConfigOrThrow();
  const puzzles = await puzzleModel.listPuzzles();
  if (puzzles.length === 0) {
    throw conflict('Agrega al menos una obra antes de definir la meta.', 'NO_PUZZLES');
  }
  if (targetPuzzles > puzzles.length) {
    throw badRequest(`La meta no puede superar las ${puzzles.length} obras disponibles.`);
  }

  if (Number(config.target_puzzles || 0) === targetPuzzles) {
    return { targetPuzzles, reset: false };
  }

  await withWriteTransaction(async (tx) => {
    await tx.execute({
      sql: 'UPDATE config SET target_puzzles = ? WHERE id = 1',
      args: [targetPuzzles],
    });
    await clearGameInTransaction(tx);
  });

  gameEvents.emit('game:reset');
  return { targetPuzzles, reset: true };
}

/**
 * Valida y aplica un encaje. Toda la comprobación de piezas, avance y ganador ocurre
 * dentro de una transacción de escritura; el UPDATE condicional garantiza un único ganador.
 */
export async function snapPiece(playerId, { puzzleIndex, pieceIndex }) {
  if (!Number.isInteger(puzzleIndex) || puzzleIndex < 0 || !Number.isInteger(pieceIndex) || pieceIndex < 0) {
    throw badRequest('Los índices de pieza no son válidos.');
  }

  const { rejection, accepted } = await withWriteTransaction(async (tx) => {
    const now = new Date().toISOString();
    const playerRow = await playerModel.findById(playerId, tx);
    if (!playerRow) throw unauthorized('Jugador no encontrado.');

    const config = await getConfig(tx);
    const puzzles = await puzzleModel.listPuzzles(tx);
    const target = Number(config?.target_puzzles || 0);

    if (!config || puzzles.length === 0 || target < 1 || target > puzzles.length) {
      throw conflict('La partida aún no está configurada.', 'GAME_NOT_READY');
    }

    const progressRow = await progressModel.ensureProgress(playerId, now, tx);
    markPlayerActive(playerId);
    const currentIndex = Number(progressRow.puzzle_index || 0);
    const placed = parsePlacedPieces(progressRow.placed_pieces);
    const currentProgress = {
      puzzleIndex: currentIndex,
      placedPieces: placed,
      updatedAt: progressRow.updated_at || now,
    };

    const round = resolveRoundState(config);
    if (round.status !== 'playing') {
      return {
        rejection: rejectResult('round_not_started', {
          pieceIndex,
          requestedPuzzleIndex: puzzleIndex,
          progress: currentProgress,
        }),
        accepted: null,
      };
    }
    const hasSeat = await ensureSeatInTx('puzzle', playerId, config.max_players, now, tx);
    if (!hasSeat) {
      return {
        rejection: rejectResult('room_full', {
          pieceIndex,
          requestedPuzzleIndex: puzzleIndex,
          progress: currentProgress,
        }),
        accepted: null,
      };
    }
    if (puzzleIndex !== currentIndex) {
      return {
        rejection: rejectResult('stale', { pieceIndex, requestedPuzzleIndex: puzzleIndex, progress: currentProgress }),
        accepted: null,
      };
    }
    if (currentIndex >= target) {
      return {
        rejection: rejectResult('already_finished', {
          pieceIndex,
          requestedPuzzleIndex: puzzleIndex,
          progress: currentProgress,
        }),
        accepted: null,
      };
    }

    const puzzle = puzzles[currentIndex];
    if (!puzzle) {
      return {
        rejection: rejectResult('invalid_puzzle', {
          pieceIndex,
          requestedPuzzleIndex: puzzleIndex,
          progress: currentProgress,
        }),
        accepted: null,
      };
    }
    if (pieceIndex >= Number(puzzle.piece_count)) {
      return {
        rejection: rejectResult('invalid_piece', {
          pieceIndex,
          requestedPuzzleIndex: puzzleIndex,
          progress: currentProgress,
        }),
        accepted: null,
      };
    }
    if (placed.includes(pieceIndex)) {
      return {
        rejection: rejectResult('duplicate_piece', {
          pieceIndex,
          requestedPuzzleIndex: puzzleIndex,
          progress: currentProgress,
        }),
        accepted: null,
      };
    }

    const nextPlaced = [...placed, pieceIndex].sort((a, b) => a - b);
    let nextPuzzleIndex = currentIndex;
    let placedAfter = nextPlaced;
    let puzzleCompleted = false;
    let gameCompleted = false;

    if (nextPlaced.length === Number(puzzle.piece_count)) {
      puzzleCompleted = true;
      nextPuzzleIndex = currentIndex + 1;
      placedAfter = [];
      gameCompleted = nextPuzzleIndex >= target;
    }

    let newWinner = false;
    let winnerId = config.winner_player_id || null;

    if (gameCompleted) {
      const claim = await tx.execute({
        sql: `UPDATE config
              SET winner_player_id = ?, won_at = ?, updated_at = ?
              WHERE id = 1 AND winner_player_id IS NULL`,
        args: [playerId, now, now],
      });
      if (Number(claim.rowsAffected) === 1) {
        newWinner = true;
        winnerId = playerId;
      }
    }

    await progressModel.updateProgress(
      playerId,
      { puzzleIndex: nextPuzzleIndex, placedPieces: placedAfter, updatedAt: now },
      tx,
    );

    let winner = null;
    if (winnerId) {
      const winnerRow =
        winnerId === playerId ? playerRow : await playerModel.findById(winnerId, tx);
      if (winnerRow) {
        winner = {
          playerId: winnerRow.id,
          displayName: displayName(winnerRow.nombre, winnerRow.apellido),
          wonAt: newWinner ? now : config.won_at || null,
        };
      }
    }

    return {
      rejection: null,
      accepted: {
        ok: true,
        reason: null,
        pieceIndex,
        requestedPuzzleIndex: puzzleIndex,
        progress: {
          puzzleIndex: nextPuzzleIndex,
          placedPieces: placedAfter,
          updatedAt: now,
        },
        puzzleCompleted,
        gameCompleted,
        newWinner,
        winner,
      },
    };
  });

  if (rejection) return rejection;

  if (accepted.newWinner) {
    gameEvents.emit('game:finished', { winner: accepted.winner });
    gameEvents.emit('leaderboard:changed', { immediate: true });
  } else if (accepted.puzzleCompleted || accepted.gameCompleted) {
    gameEvents.emit('leaderboard:changed', { immediate: true });
  } else {
    gameEvents.emit('leaderboard:changed', { immediate: false });
  }

  return accepted;
}

export async function getAdminStats() {
  const data = await computeLeaderboardData();
  const [totalClicks, seat] = await Promise.all([
    promoClickModel.countAllClicks(),
    getRoomCapacity('puzzle', data.config?.max_players),
  ]);
  const started = (entry) =>
    entry.finished || entry.completedPuzzles > 0 || entry.piecesInCurrent > 0;

  return {
    players: data.registeredCount,
    onlinePlayers: data.onlineCount,
    inactivePlayers: Math.max(0, data.registeredCount - data.onlineCount),
    progressPlayers: data.allEntries.filter(started).length,
    activePlayers: data.allEntries.filter((entry) => !entry.finished && started(entry)).length,
    finishedPlayers: data.finishedCount,
    totalClicks,
    winner: data.winner,
    targetPuzzles: data.target,
    round: data.round,
    maxPlayers: seat.maxPlayers,
    seatsUsed: seat.seatsUsed,
    isFull: seat.isFull,
  };
}
