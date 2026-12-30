import { getDb, withWriteLock, withWriteTransaction } from '../config/database.js';
import { getConfig } from '../models/config.model.js';
import * as playerModel from '../models/player.model.js';
import { badRequest, notFound, unauthorized } from '../utils/ApiError.js';
import { createId } from '../utils/crypto.js';
import { gameEvents } from '../utils/events.js';
import { cleanDisplayText, displayName, publicPlayer } from '../utils/names.js';
import {
  buildPublicBranding,
  buildPublicPromo,
  getConfigOrThrow,
  resolveRoundState,
} from './config.service.js';
import { createImageAsset, removeImageAsset } from './image.service.js';
import { isPlayerOnline, markPlayerActive } from './presence.service.js';
import {
  claimRoomSeat,
  clearRoomSeatsInTx,
  ensureSeatInTx,
  getRoomCapacity,
  updateRoomMaxPlayers,
} from './seat.service.js';

export const MAX_MEMORY_CARDS = 12;

export const MEMORY_DIFFICULTIES = Object.freeze({
  easy: Object.freeze({ key: 'easy', label: 'Fácil', cols: 4, rows: 3, totalPairs: 6 }),
  medium: Object.freeze({ key: 'medium', label: 'Medio', cols: 4, rows: 4, totalPairs: 8 }),
  hard: Object.freeze({ key: 'hard', label: 'Difícil', cols: 6, rows: 4, totalPairs: 12 }),
});

export const MEMORY_LEADERBOARD_TOP = 15;
export const MEMORY_COUNTDOWN_SECONDS = 5;

let memoryCountdownTimer = null;

function cancelMemoryCountdownTimer() {
  if (memoryCountdownTimer) {
    clearTimeout(memoryCountdownTimer);
    memoryCountdownTimer = null;
  }
}

export function getDifficultySpec(difficulty) {
  return MEMORY_DIFFICULTIES[difficulty] || MEMORY_DIFFICULTIES.medium;
}

function parseMatchedPairs(raw, totalPairs) {
  let parsed;
  try {
    parsed = JSON.parse(raw || '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const unique = new Set();
  for (const val of parsed) {
    if (Number.isInteger(val) && val >= 0 && val < totalPairs) unique.add(val);
  }
  return [...unique].sort((a, b) => a - b);
}

async function getMemoryConfigRow(exec = getDb()) {
  const res = await exec.execute('SELECT * FROM memory_config WHERE id = 1');
  if (res.rows[0]) return res.rows[0];
  const now = new Date().toISOString();
  await exec.execute({
    sql: 'INSERT OR IGNORE INTO memory_config (id, updated_at) VALUES (1, ?)',
    args: [now],
  });
  const retry = await exec.execute('SELECT * FROM memory_config WHERE id = 1');
  return retry.rows[0];
}

async function getMemoryProgressRow(playerId, exec = getDb()) {
  const res = await exec.execute({
    sql: 'SELECT player_id, matched_pairs, moves, elapsed_ms, updated_at FROM memory_progress WHERE player_id = ?',
    args: [playerId],
  });
  return res.rows[0] || null;
}

async function ensureMemoryProgress(playerId, now, exec = getDb()) {
  await exec.execute({
    sql: `INSERT OR IGNORE INTO memory_progress (player_id, matched_pairs, moves, elapsed_ms, updated_at)
          VALUES (?, '[]', 0, 0, ?)`,
    args: [playerId, now],
  });
  return getMemoryProgressRow(playerId, exec);
}

function serializeMemoryProgress(row, totalPairs) {
  if (!row) return { matchedPairs: [], moves: 0, elapsedMs: 0, updatedAt: null };
  return {
    matchedPairs: parseMatchedPairs(row.matched_pairs, totalPairs),
    moves: Math.max(0, Number(row.moves || 0)),
    elapsedMs: Math.max(0, Number(row.elapsed_ms || 0)),
    updatedAt: row.updated_at || null,
  };
}

export async function listMemoryCards(exec = getDb()) {
  const res = await exec.execute(
    'SELECT id, title, image_url, image_key, position, created_at FROM memory_cards ORDER BY position ASC, created_at ASC',
  );
  return res.rows.map((row) => ({
    id: row.id,
    title: row.title,
    imageUrl: row.image_url,
    position: Number(row.position || 0),
  }));
}

function titleFromFilename(originalname, index) {
  const base = String(originalname || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ');
  const cleaned = cleanDisplayText(base).slice(0, 32);
  return cleaned.length >= 2 ? cleaned : `Tarjeta ${index + 1}`;
}

export async function addMemoryCardsBatch(files, customTitle = '') {
  if (!Array.isArray(files) || files.length === 0) {
    throw badRequest('Selecciona al menos una imagen para las tarjetas de Memoria.');
  }
  const existing = await listMemoryCards();
  if (existing.length + files.length > MAX_MEMORY_CARDS) {
    const slots = Math.max(0, MAX_MEMORY_CARDS - existing.length);
    throw badRequest(
      slots === 0
        ? `Ya tienes el máximo de ${MAX_MEMORY_CARDS} tarjetas personalizadas. Elimina alguna para subir nuevas.`
        : `Solo caben ${slots} ${slots === 1 ? 'tarjeta más' : 'tarjetas más'} (máximo ${MAX_MEMORY_CARDS} en total).`,
    );
  }

  const uploaded = [];
  try {
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const asset = await createImageAsset(file.buffer, file.mimetype, 'memory');
      const cleanedTitle =
        files.length === 1 && customTitle
          ? cleanDisplayText(customTitle).slice(0, 32)
          : titleFromFilename(file.originalname, existing.length + i);
      uploaded.push({
        id: createId(),
        title: cleanedTitle || `Tarjeta ${existing.length + i + 1}`,
        url: asset.url,
        key: asset.key,
        position: existing.length + i,
      });
    }

    const now = new Date().toISOString();
    await withWriteTransaction(async (tx) => {
      for (const item of uploaded) {
        await tx.execute({
          sql: `INSERT INTO memory_cards (id, title, image_url, image_key, position, created_at)
                VALUES (?, ?, ?, ?, ?, ?)`,
          args: [item.id, item.title, item.url, item.key, item.position, now],
        });
      }
    });
  } catch (error) {
    for (const item of uploaded) {
      await removeImageAsset(item.key).catch(() => {});
    }
    throw error;
  }

  await resetMemoryGame({ broadcast: true });
  return { added: uploaded.length, cards: await listMemoryCards() };
}

export async function deleteMemoryCard(id) {
  const res = await getDb().execute({
    sql: 'SELECT id, image_key FROM memory_cards WHERE id = ?',
    args: [id],
  });
  const row = res.rows[0];
  if (!row) throw notFound('Tarjeta de Memoria no encontrada.');

  await withWriteTransaction(async (tx) => {
    await tx.execute({ sql: 'DELETE FROM memory_cards WHERE id = ?', args: [id] });
    const rest = await tx.execute('SELECT id FROM memory_cards ORDER BY position ASC, created_at ASC');
    for (let i = 0; i < rest.rows.length; i += 1) {
      await tx.execute({
        sql: 'UPDATE memory_cards SET position = ? WHERE id = ?',
        args: [i, rest.rows[i].id],
      });
    }
  });

  if (row.image_key) await removeImageAsset(row.image_key).catch(() => {});
  await resetMemoryGame({ broadcast: true });
  return { deleted: true, cards: await listMemoryCards() };
}

export async function getPublicMemoryState({ playerId = null } = {}) {
  const [siteConfig, memConfig, cards] = await Promise.all([
    getConfigOrThrow(),
    getMemoryConfigRow(),
    listMemoryCards(),
  ]);
  const seat = await getRoomCapacity('memory', memConfig.max_players, { playerId });
  const spec = getDifficultySpec(memConfig.difficulty);
  const round = resolveRoundState(memConfig);

  let winner = null;
  if (memConfig.winner_player_id) {
    const winnerRow = await playerModel.findById(memConfig.winner_player_id);
    if (winnerRow) {
      const winnerProg = await getMemoryProgressRow(winnerRow.id);
      winner = {
        playerId: winnerRow.id,
        displayName: displayName(winnerRow.nombre, winnerRow.apellido),
        wonAt: memConfig.won_at || null,
        moves: Number(winnerProg?.moves || 0),
        elapsedMs: Number(winnerProg?.elapsed_ms || 0),
      };
    }
  }

  return {
    revision: Number(memConfig.game_revision || 1),
    difficulty: spec.key,
    difficultyLabel: spec.label,
    cols: spec.cols,
    rows: spec.rows,
    totalPairs: spec.totalPairs,
    deckSeed: memConfig.deck_seed || 'museo-memoria-1',
    cards,
    round,
    winner,
    maxPlayers: seat.maxPlayers,
    seatsUsed: seat.seatsUsed,
    isFull: seat.isFull,
    hasSeat: seat.hasSeat,
    branding: buildPublicBranding(siteConfig),
    promo: buildPublicPromo(siteConfig),
  };
}

async function computeMemoryLeaderboardData(exec = getDb()) {
  const memConfig = await getMemoryConfigRow(exec);
  const spec = getDifficultySpec(memConfig.difficulty);
  const round = resolveRoundState(memConfig);
  const winnerId = memConfig.winner_player_id || null;

  const res = await exec.execute(`
    SELECT
      p.id,
      p.nombre,
      p.apellido,
      p.created_at,
      p.last_seen_at,
      mp.matched_pairs,
      mp.moves,
      mp.elapsed_ms,
      mp.updated_at AS progress_updated_at
    FROM players p
    LEFT JOIN memory_progress mp ON mp.player_id = p.id
    ORDER BY p.created_at ASC
  `);

  const rawEntries = res.rows.map((row) => {
    const playerId = row.id;
    const isWinner = Boolean(winnerId && winnerId === playerId);
    const matched = parseMatchedPairs(row.matched_pairs, spec.totalPairs);
    const matchedCount = isWinner ? spec.totalPairs : matched.length;
    const moves = Math.max(0, Number(row.moves || 0));
    const elapsedMs = Math.max(0, Number(row.elapsed_ms || 0));
    const finished = isWinner || matchedCount >= spec.totalPairs;
    const percentRaw = spec.totalPairs > 0 ? Math.min(100, (matchedCount / spec.totalPairs) * 100) : 0;
    const online = isPlayerOnline(playerId, row.last_seen_at);
    const hasProgress = finished || matchedCount > 0 || moves > 0;
    const updatedAt = row.progress_updated_at || row.created_at;

    return {
      playerId,
      displayName: displayName(row.nombre, row.apellido),
      matchedCount,
      totalPairs: spec.totalPairs,
      // Compatibilidad con LeaderboardList
      completedPuzzles: matchedCount,
      moves,
      elapsedMs,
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
    if (a.matchedCount !== b.matchedCount) return b.matchedCount - a.matchedCount;
    if (a.finished && b.finished && a.elapsedMs !== b.elapsedMs) return a.elapsedMs - b.elapsedMs;
    if (a.moves !== b.moves && (a.matchedCount > 0 || b.matchedCount > 0)) return a.moves - b.moves;
    if (a.online !== b.online) return a.online ? -1 : 1;
    if (a.updatedMs !== b.updatedMs) return a.updatedMs - b.updatedMs;
    return a.playerId.localeCompare(b.playerId);
  });

  const stripInternal = (entry, index) => {
    const { percentRaw, updatedMs, createdMs, hasProgress, ...rest } = entry;
    void percentRaw;
    void updatedMs;
    void createdMs;
    void hasProgress;
    return { rank: index + 1, ...rest };
  };

  const allEntries = rawEntries.map(stripInternal);
  const visibleRaw = rawEntries.filter((entry) => {
    if (round.status === 'waiting' && !winnerId) return entry.online;
    return entry.online || entry.hasProgress || entry.isWinner;
  });
  const entries = visibleRaw.map(stripInternal);

  const byPlayerId = new Map(allEntries.map((entry) => [entry.playerId, entry]));
  for (const entry of entries) byPlayerId.set(entry.playerId, entry);

  const winnerEntry = winnerId ? byPlayerId.get(winnerId) || null : null;
  const winner = winnerEntry
    ? {
        playerId: winnerEntry.playerId,
        displayName: winnerEntry.displayName,
        wonAt: memConfig.won_at || null,
        moves: winnerEntry.moves,
        elapsedMs: winnerEntry.elapsedMs,
      }
    : null;

  const onlineCount = rawEntries.filter((entry) => entry.online).length;

  return {
    memConfig,
    spec,
    round,
    entries,
    allEntries,
    byPlayerId,
    winner,
    totalPlayers: entries.length,
    onlineCount,
    registeredCount: allEntries.length,
    finishedCount: entries.filter((entry) => entry.finished).length,
    revision: Number(memConfig.game_revision || 1),
  };
}

export async function getMemoryLeaderboardSnapshot({ limit = MEMORY_LEADERBOARD_TOP, playerId = null } = {}) {
  const data = await computeMemoryLeaderboardData();
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || MEMORY_LEADERBOARD_TOP));
  return {
    top: data.entries.slice(0, safeLimit),
    you: playerId ? data.byPlayerId.get(playerId) || null : null,
    totalPlayers: data.totalPlayers,
    onlineCount: data.onlineCount,
    registeredCount: data.registeredCount,
    finishedCount: data.finishedCount,
    winner: data.winner,
    revision: data.revision,
    generatedAt: new Date().toISOString(),
  };
}

export async function getBroadcastMemoryLeaderboard(limit = MEMORY_LEADERBOARD_TOP) {
  const data = await computeMemoryLeaderboardData();
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || MEMORY_LEADERBOARD_TOP));
  return {
    top: data.entries.slice(0, safeLimit),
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

export async function buildMemoryPlayerSession(playerId) {
  const playerRow = await playerModel.findById(playerId);
  if (!playerRow) throw unauthorized('Jugador no encontrado.');

  const game = await getPublicMemoryState({ playerId });
  const progRow = await getMemoryProgressRow(playerId);
  const leaderboard = await getMemoryLeaderboardSnapshot({ playerId });

  return {
    role: 'player',
    player: publicPlayer(playerRow),
    progress: serializeMemoryProgress(progRow, game.totalPairs),
    game,
    leaderboard,
  };
}

export async function joinMemoryRoom(playerId) {
  const seat = await claimRoomSeat('memory', playerId);
  const session = await buildMemoryPlayerSession(playerId);
  return { seat, session };
}

export async function updateMemoryMaxPlayers(rawMaxPlayers) {
  await updateRoomMaxPlayers('memory', rawMaxPlayers);
  return getPublicMemoryState();
}

export async function buildMemoryViewerSession() {
  const [game, leaderboard] = await Promise.all([
    getPublicMemoryState(),
    getMemoryLeaderboardSnapshot({ limit: 30 }),
  ]);
  return {
    role: 'viewer',
    player: null,
    progress: null,
    game,
    leaderboard,
  };
}

/**
 * Registra un intento o pareja encontrada en Memoria dentro de una transacción.
 * Garantiza un único ganador oficial atómico.
 */
export async function recordMemoryMove(playerId, { pairId = null, matched = false, moves = null, elapsedMs = 0 } = {}) {
  const safeElapsed = Math.max(0, Math.min(3_600_000, Math.round(Number(elapsedMs) || 0)));
  const clientMoves = Number.isFinite(Number(moves)) && Number(moves) > 0 ? Math.min(5000, Math.floor(Number(moves))) : null;

  const result = await withWriteTransaction(async (tx) => {
    const now = new Date().toISOString();
    const playerRow = await playerModel.findById(playerId, tx);
    if (!playerRow) throw unauthorized('Jugador no encontrado.');

    const memConfig = await getMemoryConfigRow(tx);
    const spec = getDifficultySpec(memConfig.difficulty);
    const round = resolveRoundState(memConfig);

    const progRow = await ensureMemoryProgress(playerId, now, tx);
    markPlayerActive(playerId);
    const currentMatched = parseMatchedPairs(progRow.matched_pairs, spec.totalPairs);
    const currentMoves = Math.max(0, Number(progRow.moves || 0));
    const currentElapsed = Math.max(0, Number(progRow.elapsed_ms || 0));

    if (round.status !== 'playing') {
      return {
        ok: false,
        reason: 'round_not_started',
        progress: { matchedPairs: currentMatched, moves: currentMoves, elapsedMs: currentElapsed, updatedAt: progRow.updated_at },
        gameCompleted: false,
        newWinner: false,
        winner: null,
      };
    }

    const hasSeat = await ensureSeatInTx('memory', playerId, memConfig.max_players, now, tx);
    if (!hasSeat) {
      return {
        ok: false,
        reason: 'room_full',
        progress: { matchedPairs: currentMatched, moves: currentMoves, elapsedMs: currentElapsed, updatedAt: progRow.updated_at },
        gameCompleted: false,
        newWinner: false,
        winner: null,
      };
    }

    if (currentMatched.length >= spec.totalPairs) {
      return {
        ok: false,
        reason: 'already_finished',
        progress: { matchedPairs: currentMatched, moves: currentMoves, elapsedMs: currentElapsed, updatedAt: progRow.updated_at },
        gameCompleted: true,
        newWinner: false,
        winner: null,
      };
    }

    let nextMatched = currentMatched;
    if (matched) {
      const idx = Number(pairId);
      if (!Number.isInteger(idx) || idx < 0 || idx >= spec.totalPairs) {
        throw badRequest('El identificador de pareja no es válido.');
      }
      if (!currentMatched.includes(idx)) {
        nextMatched = [...currentMatched, idx].sort((a, b) => a - b);
      }
    }

    const nextMoves = clientMoves ? Math.max(currentMoves + 1, clientMoves) : currentMoves + 1;
    const nextElapsed = Math.max(currentElapsed, safeElapsed);
    const gameCompleted = nextMatched.length >= spec.totalPairs;

    let newWinner = false;
    let winnerId = memConfig.winner_player_id || null;

    if (gameCompleted) {
      const claim = await tx.execute({
        sql: `UPDATE memory_config
              SET winner_player_id = ?, won_at = ?, updated_at = ?
              WHERE id = 1 AND winner_player_id IS NULL`,
        args: [playerId, now, now],
      });
      if (Number(claim.rowsAffected) === 1) {
        newWinner = true;
        winnerId = playerId;
      }
    }

    await tx.execute({
      sql: `UPDATE memory_progress
            SET matched_pairs = ?, moves = ?, elapsed_ms = ?, updated_at = ?
            WHERE player_id = ?`,
      args: [JSON.stringify(nextMatched), nextMoves, nextElapsed, now, playerId],
    });

    let winner = null;
    if (winnerId) {
      const winnerRow = winnerId === playerId ? playerRow : await playerModel.findById(winnerId, tx);
      if (winnerRow) {
        winner = {
          playerId: winnerRow.id,
          displayName: displayName(winnerRow.nombre, winnerRow.apellido),
          wonAt: newWinner ? now : memConfig.won_at || null,
          moves: winnerId === playerId ? nextMoves : 0,
          elapsedMs: winnerId === playerId ? nextElapsed : 0,
        };
      }
    }

    return {
      ok: true,
      reason: null,
      progress: {
        matchedPairs: nextMatched,
        moves: nextMoves,
        elapsedMs: nextElapsed,
        updatedAt: now,
      },
      gameCompleted,
      newWinner,
      winner,
    };
  });

  if (!result.ok) return result;

  if (result.newWinner) {
    gameEvents.emit('memory:finished', { winner: result.winner });
    gameEvents.emit('memory:leaderboard:changed', { immediate: true });
  } else if (matched || result.gameCompleted) {
    gameEvents.emit('memory:leaderboard:changed', { immediate: true });
  } else {
    gameEvents.emit('memory:leaderboard:changed', { immediate: false });
  }

  return result;
}

export async function resetMemoryGame({ broadcast = true, difficulty = null } = {}) {
  cancelMemoryCountdownTimer();
  await withWriteTransaction(async (tx) => {
    const now = new Date().toISOString();
    const nextSeed = `mem-${createId().slice(0, 8)}`;
    await tx.execute('DELETE FROM memory_progress');
    await clearRoomSeatsInTx('memory', tx);

    if (difficulty) {
      const spec = MEMORY_DIFFICULTIES[difficulty];
      if (!spec) throw badRequest('Dificultad no válida. Usa easy, medium o hard.');
      await tx.execute({
        sql: `UPDATE memory_config
              SET difficulty = ?,
                  winner_player_id = NULL,
                  won_at = NULL,
                  round_status = 'waiting',
                  round_starts_at = NULL,
                  deck_seed = ?,
                  game_revision = game_revision + 1,
                  updated_at = ?
              WHERE id = 1`,
        args: [spec.key, nextSeed, now],
      });
    } else {
      await tx.execute({
        sql: `UPDATE memory_config
              SET winner_player_id = NULL,
                  won_at = NULL,
                  round_status = 'waiting',
                  round_starts_at = NULL,
                  deck_seed = ?,
                  game_revision = game_revision + 1,
                  updated_at = ?
              WHERE id = 1`,
        args: [nextSeed, now],
      });
    }
  });

  if (broadcast) gameEvents.emit('memory:reset');
  return getPublicMemoryState();
}

export async function startMemoryRound({ countdownSeconds = MEMORY_COUNTDOWN_SECONDS } = {}) {
  cancelMemoryCountdownTimer();
  const safeSeconds = Math.max(1, Math.min(30, Number(countdownSeconds) || MEMORY_COUNTDOWN_SECONDS));
  const now = new Date();
  const startsAtIso = new Date(now.getTime() + safeSeconds * 1000).toISOString();

  const current = await getMemoryConfigRow();
  const hadWinner = Boolean(current?.winner_player_id);
  const nextSeed = hadWinner ? `mem-${createId().slice(0, 8)}` : current.deck_seed;

  await withWriteTransaction(async (tx) => {
    if (hadWinner) {
      await tx.execute('DELETE FROM memory_progress');
      await clearRoomSeatsInTx('memory', tx);
      await tx.execute({
        sql: `UPDATE memory_config
              SET winner_player_id = NULL,
                  won_at = NULL,
                  round_status = 'countdown',
                  round_starts_at = ?,
                  deck_seed = ?,
                  game_revision = game_revision + 1,
                  updated_at = ?
              WHERE id = 1`,
        args: [startsAtIso, nextSeed, now.toISOString()],
      });
    } else {
      await tx.execute({
        sql: `UPDATE memory_config
              SET round_status = 'countdown',
                  round_starts_at = ?,
                  updated_at = ?
              WHERE id = 1`,
        args: [startsAtIso, now.toISOString()],
      });
    }
  });

  if (hadWinner) {
    gameEvents.emit('memory:reset');
  } else {
    gameEvents.emit('memory:updated');
    gameEvents.emit('memory:leaderboard:changed', { immediate: true });
  }

  memoryCountdownTimer = setTimeout(async () => {
    memoryCountdownTimer = null;
    try {
      const activated = await withWriteLock(async () => {
        const latest = await getMemoryConfigRow();
        if (latest?.round_status === 'countdown' && latest?.round_starts_at === startsAtIso) {
          await getDb().execute({
            sql: `UPDATE memory_config SET round_status = 'playing', updated_at = ? WHERE id = 1`,
            args: [new Date().toISOString()],
          });
          return true;
        }
        return false;
      });
      if (activated) {
        gameEvents.emit('memory:updated');
        gameEvents.emit('memory:leaderboard:changed', { immediate: true });
      }
    } catch (error) {
      console.error('[memory] Error al activar la partida tras la cuenta regresiva:', error.message);
    }
  }, safeSeconds * 1000 + 60);
  memoryCountdownTimer.unref?.();

  return getPublicMemoryState();
}

export async function getMemoryAdminOverview() {
  const [game, data] = await Promise.all([getPublicMemoryState(), computeMemoryLeaderboardData()]);
  return {
    game,
    stats: {
      players: data.registeredCount,
      onlinePlayers: data.onlineCount,
      inactivePlayers: Math.max(0, data.registeredCount - data.onlineCount),
      finishedPlayers: data.finishedCount,
      winner: data.winner,
      round: data.round,
      maxPlayers: game.maxPlayers,
      seatsUsed: game.seatsUsed,
      isFull: game.isFull,
    },
    leaderboard: {
      top: data.entries.slice(0, 30),
      you: null,
      totalPlayers: data.totalPlayers,
      onlineCount: data.onlineCount,
      registeredCount: data.registeredCount,
      finishedCount: data.finishedCount,
      winner: data.winner,
      revision: data.revision,
      generatedAt: new Date().toISOString(),
    },
  };
}
