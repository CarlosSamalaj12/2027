import { getDb, withWriteLock, withWriteTransaction } from '../config/database.js';
import * as playerModel from '../models/player.model.js';
import { badRequest, unauthorized } from '../utils/ApiError.js';
import { createId } from '../utils/crypto.js';
import { gameEvents } from '../utils/events.js';
import { displayName, publicPlayer } from '../utils/names.js';
import {
  buildPublicBranding,
  buildPublicPromo,
  getConfigOrThrow,
  resolveRoundState,
} from './config.service.js';
import { isPlayerOnline, markPlayerActive } from './presence.service.js';
import {
  claimRoomSeat,
  clearRoomSeatsInTx,
  ensureSeatInTx,
  getRoomCapacity,
  updateRoomMaxPlayers,
} from './seat.service.js';

export const WORDSEARCH_THEMES = Object.freeze({
  museo: Object.freeze({
    key: 'museo',
    label: 'Museo y Arte',
    words: [
      'LIENZO',
      'PINTURA',
      'MARCO',
      'ESTATUA',
      'GALERIA',
      'MUSEO',
      'RELIQUIA',
      'PALETA',
      'BRONCE',
      'ESCULTOR',
      'TESORO',
      'OBRA',
    ],
  }),
  animales: Object.freeze({
    key: 'animales',
    label: 'Animales',
    words: [
      'JAGUAR',
      'QUETZAL',
      'DELFIN',
      'AGUILA',
      'PANTERA',
      'TORTUGA',
      'COLIBRI',
      'CIGUEÑA',
      'BALLENA',
      'HALCON',
      'CONDOR',
      'TUCAN',
    ],
  }),
  paises: Object.freeze({
    key: 'paises',
    label: 'Países',
    words: [
      'ESPAÑA',
      'MEXICO',
      'COLOMBIA',
      'PERU',
      'ARGENTINA',
      'CHILE',
      'FRANCIA',
      'ITALIA',
      'JAPON',
      'GRECIA',
      'BRASIL',
      'EGIPTO',
    ],
  }),
  programacion: Object.freeze({
    key: 'programacion',
    label: 'Programación',
    words: [
      'CODIGO',
      'FUNCION',
      'VARIABLE',
      'SERVIDOR',
      'CLIENTE',
      'ARREGLO',
      'OBJETO',
      'DISEÑO',
      'EVENTO',
      'DATOS',
      'LOGICA',
      'MODULO',
    ],
  }),
});

export const WORDSEARCH_SIZES = Object.freeze({
  10: Object.freeze({ size: 10, label: '10 × 10', wordCount: 8, maxCustomWords: 10 }),
  12: Object.freeze({ size: 12, label: '12 × 12', wordCount: 10, maxCustomWords: 12 }),
  15: Object.freeze({ size: 15, label: '15 × 15', wordCount: 12, maxCustomWords: 15 }),
});

export const MIN_WORD_LENGTH = 3;
export const MIN_CUSTOM_WORDS = 2;

export const WORDSEARCH_LEADERBOARD_TOP = 15;
export const WORDSEARCH_COUNTDOWN_SECONDS = 5;

let wsCountdownTimer = null;

function cancelCountdownTimer() {
  if (wsCountdownTimer) {
    clearTimeout(wsCountdownTimer);
    wsCountdownTimer = null;
  }
}

export function normalizeSpanishWord(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/Á/g, 'A')
    .replace(/É/g, 'E')
    .replace(/Í/g, 'I')
    .replace(/Ó/g, 'O')
    .replace(/Ú/g, 'U')
    .replace(/Ü/g, 'U')
    .replace(/[^A-ZÑ]/g, '');
}

export function getThemeSpec(theme) {
  if (theme === 'custom') {
    return { key: 'custom', label: 'Personalizado', words: [] };
  }
  return WORDSEARCH_THEMES[theme] || WORDSEARCH_THEMES.museo;
}

export function getSizeSpec(size) {
  return WORDSEARCH_SIZES[Number(size)] || WORDSEARCH_SIZES[10];
}

function parseStoredCustomWords(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeSpanishWord).filter(Boolean);
  } catch {
    return [];
  }
}

export function validateCustomWords(rawInput, gridSize) {
  const sizeSpec = getSizeSpec(gridSize);
  const maxLen = sizeSpec.size;
  const maxCount = sizeSpec.maxCustomWords;

  const tokens = Array.isArray(rawInput)
    ? rawInput
    : String(rawInput || '')
        .split(/[\n,;]+/)
        .map((item) => item.trim())
        .filter(Boolean);

  const unique = [];
  const seen = new Set();

  for (const rawToken of tokens) {
    const word = normalizeSpanishWord(rawToken);
    if (!word) {
      throw badRequest(`"${rawToken}" no contiene letras válidas (usa solo letras A–Z y Ñ).`);
    }
    if (word.length < MIN_WORD_LENGTH) {
      throw badRequest(`"${word}" es muy corta: debe tener al menos ${MIN_WORD_LENGTH} letras.`);
    }
    if (word.length > maxLen) {
      throw badRequest(
        `"${word}" tiene ${word.length} letras y no cabe en una cuadrícula ${maxLen}×${maxLen} (máximo ${maxLen} letras).`,
      );
    }
    if (!seen.has(word)) {
      seen.add(word);
      unique.push(word);
    }
  }

  if (unique.length < MIN_CUSTOM_WORDS) {
    throw badRequest(`Escribe al menos ${MIN_CUSTOM_WORDS} palabras diferentes para la sopa de letras.`);
  }
  if (unique.length > maxCount) {
    throw badRequest(
      `En una cuadrícula ${maxLen}×${maxLen} puedes poner como máximo ${maxCount} palabras (enviaste ${unique.length}).`,
    );
  }

  return unique;
}

export function getRoundWords(themeKey, gridSize, customWordsRaw = null) {
  const sizeSpec = getSizeSpec(gridSize);
  if (themeKey === 'custom') {
    const stored = Array.isArray(customWordsRaw)
      ? customWordsRaw.map(normalizeSpanishWord)
      : parseStoredCustomWords(customWordsRaw);
    const valid = stored.filter((w) => w.length >= MIN_WORD_LENGTH && w.length <= sizeSpec.size);
    if (valid.length >= MIN_CUSTOM_WORDS) return valid.slice(0, sizeSpec.maxCustomWords);
  }
  const theme = WORDSEARCH_THEMES[themeKey] || WORDSEARCH_THEMES.museo;
  return theme.words
    .map(normalizeSpanishWord)
    .filter((w) => w.length >= MIN_WORD_LENGTH && w.length <= sizeSpec.size)
    .slice(0, sizeSpec.wordCount);
}

function parseFoundWords(raw, allowedSet) {
  let parsed;
  try {
    parsed = JSON.parse(raw || '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const unique = new Set();
  for (const w of parsed) {
    const clean = normalizeSpanishWord(w);
    if (clean && allowedSet.has(clean)) unique.add(clean);
  }
  return [...unique];
}

async function getWsConfigRow(exec = getDb()) {
  const res = await exec.execute('SELECT * FROM wordsearch_config WHERE id = 1');
  if (res.rows[0]) return res.rows[0];
  const now = new Date().toISOString();
  await exec.execute({
    sql: 'INSERT OR IGNORE INTO wordsearch_config (id, updated_at) VALUES (1, ?)',
    args: [now],
  });
  const retry = await exec.execute('SELECT * FROM wordsearch_config WHERE id = 1');
  return retry.rows[0];
}

async function getWsProgressRow(playerId, exec = getDb()) {
  const res = await exec.execute({
    sql: 'SELECT player_id, found_words, hints_used, elapsed_ms, updated_at FROM wordsearch_progress WHERE player_id = ?',
    args: [playerId],
  });
  return res.rows[0] || null;
}

async function ensureWsProgress(playerId, now, exec = getDb()) {
  await exec.execute({
    sql: `INSERT OR IGNORE INTO wordsearch_progress (player_id, found_words, hints_used, elapsed_ms, updated_at)
          VALUES (?, '[]', 0, 0, ?)`,
    args: [playerId, now],
  });
  return getWsProgressRow(playerId, exec);
}

function serializeWsProgress(row, allowedSet) {
  if (!row) return { foundWords: [], hintsUsed: 0, elapsedMs: 0, updatedAt: null };
  return {
    foundWords: parseFoundWords(row.found_words, allowedSet),
    hintsUsed: Math.max(0, Number(row.hints_used || 0)),
    elapsedMs: Math.max(0, Number(row.elapsed_ms || 0)),
    updatedAt: row.updated_at || null,
  };
}

export async function getPublicWordSearchState({ playerId = null } = {}) {
  const [siteConfig, wsConfig] = await Promise.all([getConfigOrThrow(), getWsConfigRow()]);
  const seat = await getRoomCapacity('wordsearch', wsConfig.max_players, { playerId });
  const theme = getThemeSpec(wsConfig.theme);
  const sizeSpec = getSizeSpec(wsConfig.grid_size);
  const customWords = parseStoredCustomWords(wsConfig.custom_words);
  const words = getRoundWords(theme.key, sizeSpec.size, customWords);
  const round = resolveRoundState(wsConfig);

  let winner = null;
  if (wsConfig.winner_player_id) {
    const winnerRow = await playerModel.findById(wsConfig.winner_player_id);
    if (winnerRow) {
      const winnerProg = await getWsProgressRow(winnerRow.id);
      winner = {
        playerId: winnerRow.id,
        displayName: displayName(winnerRow.nombre, winnerRow.apellido),
        wonAt: wsConfig.won_at || null,
        hintsUsed: Number(winnerProg?.hints_used || 0),
        elapsedMs: Number(winnerProg?.elapsed_ms || 0),
      };
    }
  }

  return {
    revision: Number(wsConfig.game_revision || 1),
    theme: theme.key,
    themeLabel: theme.label,
    gridSize: sizeSpec.size,
    maxCustomWords: sizeSpec.maxCustomWords,
    wordCount: words.length,
    words,
    customWords,
    boardSeed: wsConfig.board_seed || 'museo-sopa-1',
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

async function computeWordSearchLeaderboardData(exec = getDb()) {
  const wsConfig = await getWsConfigRow(exec);
  const theme = getThemeSpec(wsConfig.theme);
  const sizeSpec = getSizeSpec(wsConfig.grid_size);
  const words = getRoundWords(theme.key, sizeSpec.size, wsConfig.custom_words);
  const allowedSet = new Set(words);
  const totalWords = words.length;
  const round = resolveRoundState(wsConfig);
  const winnerId = wsConfig.winner_player_id || null;

  const res = await exec.execute(`
    SELECT
      p.id,
      p.nombre,
      p.apellido,
      p.created_at,
      p.last_seen_at,
      wp.found_words,
      wp.hints_used,
      wp.elapsed_ms,
      wp.updated_at AS progress_updated_at
    FROM players p
    LEFT JOIN wordsearch_progress wp ON wp.player_id = p.id
    ORDER BY p.created_at ASC
  `);

  const rawEntries = res.rows.map((row) => {
    const playerId = row.id;
    const isWinner = Boolean(winnerId && winnerId === playerId);
    const found = parseFoundWords(row.found_words, allowedSet);
    const foundCount = isWinner ? totalWords : found.length;
    const hintsUsed = Math.max(0, Number(row.hints_used || 0));
    const elapsedMs = Math.max(0, Number(row.elapsed_ms || 0));
    const finished = isWinner || foundCount >= totalWords;
    const percentRaw = totalWords > 0 ? Math.min(100, (foundCount / totalWords) * 100) : 0;
    const online = isPlayerOnline(playerId, row.last_seen_at);
    const hasProgress = finished || foundCount > 0 || hintsUsed > 0;
    const updatedAt = row.progress_updated_at || row.created_at;

    return {
      playerId,
      displayName: displayName(row.nombre, row.apellido),
      foundCount,
      totalWords,
      completedPuzzles: foundCount,
      hintsUsed,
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
    if (a.foundCount !== b.foundCount) return b.foundCount - a.foundCount;
    if (a.finished && b.finished && a.elapsedMs !== b.elapsedMs) return a.elapsedMs - b.elapsedMs;
    if (a.hintsUsed !== b.hintsUsed && (a.foundCount > 0 || b.foundCount > 0)) return a.hintsUsed - b.hintsUsed;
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
        wonAt: wsConfig.won_at || null,
        hintsUsed: winnerEntry.hintsUsed,
        elapsedMs: winnerEntry.elapsedMs,
      }
    : null;

  const onlineCount = rawEntries.filter((entry) => entry.online).length;

  return {
    wsConfig,
    round,
    entries,
    allEntries,
    byPlayerId,
    winner,
    totalPlayers: entries.length,
    onlineCount,
    registeredCount: allEntries.length,
    finishedCount: entries.filter((entry) => entry.finished).length,
    revision: Number(wsConfig.game_revision || 1),
  };
}

export async function getWordSearchLeaderboardSnapshot({ limit = WORDSEARCH_LEADERBOARD_TOP, playerId = null } = {}) {
  const data = await computeWordSearchLeaderboardData();
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || WORDSEARCH_LEADERBOARD_TOP));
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

export async function getBroadcastWordSearchLeaderboard(limit = WORDSEARCH_LEADERBOARD_TOP) {
  const data = await computeWordSearchLeaderboardData();
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || WORDSEARCH_LEADERBOARD_TOP));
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

export async function buildWordSearchPlayerSession(playerId) {
  const playerRow = await playerModel.findById(playerId);
  if (!playerRow) throw unauthorized('Jugador no encontrado.');

  const game = await getPublicWordSearchState({ playerId });
  const allowedSet = new Set(game.words);
  const progRow = await getWsProgressRow(playerId);
  const leaderboard = await getWordSearchLeaderboardSnapshot({ playerId });

  return {
    role: 'player',
    player: publicPlayer(playerRow),
    progress: serializeWsProgress(progRow, allowedSet),
    game,
    leaderboard,
  };
}

export async function joinWordSearchRoom(playerId) {
  const seat = await claimRoomSeat('wordsearch', playerId);
  const session = await buildWordSearchPlayerSession(playerId);
  return { seat, session };
}

export async function updateWordSearchMaxPlayers(rawMaxPlayers) {
  await updateRoomMaxPlayers('wordsearch', rawMaxPlayers);
  return getPublicWordSearchState();
}

export async function buildWordSearchViewerSession() {
  const [game, leaderboard] = await Promise.all([
    getPublicWordSearchState(),
    getWordSearchLeaderboardSnapshot({ limit: 30 }),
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
 * Registra una palabra encontrada en Sopa de Letras con ganador único atómico.
 */
export async function recordWordSearchFind(playerId, { word, hintsUsed = 0, elapsedMs = 0 } = {}) {
  const cleanWord = normalizeSpanishWord(word);
  if (!cleanWord) throw badRequest('Palabra no válida.');

  const safeHints = Math.max(0, Math.min(500, Math.floor(Number(hintsUsed) || 0)));
  const safeElapsed = Math.max(0, Math.min(3_600_000, Math.round(Number(elapsedMs) || 0)));

  const result = await withWriteTransaction(async (tx) => {
    const now = new Date().toISOString();
    const playerRow = await playerModel.findById(playerId, tx);
    if (!playerRow) throw unauthorized('Jugador no encontrado.');

    const wsConfig = await getWsConfigRow(tx);
    const words = getRoundWords(wsConfig.theme, wsConfig.grid_size, wsConfig.custom_words);
    const allowedSet = new Set(words);
    const round = resolveRoundState(wsConfig);

    const progRow = await ensureWsProgress(playerId, now, tx);
    markPlayerActive(playerId);
    const currentFound = parseFoundWords(progRow.found_words, allowedSet);
    const currentHints = Math.max(0, Number(progRow.hints_used || 0));
    const currentElapsed = Math.max(0, Number(progRow.elapsed_ms || 0));

    if (round.status !== 'playing') {
      return {
        ok: false,
        reason: 'round_not_started',
        progress: { foundWords: currentFound, hintsUsed: currentHints, elapsedMs: currentElapsed, updatedAt: progRow.updated_at },
        gameCompleted: false,
        newWinner: false,
        winner: null,
      };
    }

    const hasSeat = await ensureSeatInTx('wordsearch', playerId, wsConfig.max_players, now, tx);
    if (!hasSeat) {
      return {
        ok: false,
        reason: 'room_full',
        progress: { foundWords: currentFound, hintsUsed: currentHints, elapsedMs: currentElapsed, updatedAt: progRow.updated_at },
        gameCompleted: false,
        newWinner: false,
        winner: null,
      };
    }

    if (!allowedSet.has(cleanWord)) {
      return {
        ok: false,
        reason: 'invalid_word',
        progress: { foundWords: currentFound, hintsUsed: currentHints, elapsedMs: currentElapsed, updatedAt: progRow.updated_at },
        gameCompleted: false,
        newWinner: false,
        winner: null,
      };
    }

    const nextFound = currentFound.includes(cleanWord) ? currentFound : [...currentFound, cleanWord];
    const nextHints = Math.max(currentHints, safeHints);
    const nextElapsed = Math.max(currentElapsed, safeElapsed);
    const gameCompleted = nextFound.length >= words.length;

    let newWinner = false;
    let winnerId = wsConfig.winner_player_id || null;

    if (gameCompleted) {
      const claim = await tx.execute({
        sql: `UPDATE wordsearch_config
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
      sql: `UPDATE wordsearch_progress
            SET found_words = ?, hints_used = ?, elapsed_ms = ?, updated_at = ?
            WHERE player_id = ?`,
      args: [JSON.stringify(nextFound), nextHints, nextElapsed, now, playerId],
    });

    let winner = null;
    if (winnerId) {
      const winnerRow = winnerId === playerId ? playerRow : await playerModel.findById(winnerId, tx);
      if (winnerRow) {
        winner = {
          playerId: winnerRow.id,
          displayName: displayName(winnerRow.nombre, winnerRow.apellido),
          wonAt: newWinner ? now : wsConfig.won_at || null,
          hintsUsed: winnerId === playerId ? nextHints : 0,
          elapsedMs: winnerId === playerId ? nextElapsed : 0,
        };
      }
    }

    return {
      ok: true,
      reason: null,
      word: cleanWord,
      progress: {
        foundWords: nextFound,
        hintsUsed: nextHints,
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
    gameEvents.emit('wordsearch:finished', { winner: result.winner });
    gameEvents.emit('wordsearch:leaderboard:changed', { immediate: true });
  } else {
    gameEvents.emit('wordsearch:leaderboard:changed', { immediate: true });
  }

  return result;
}

export async function resetWordSearchGame({
  broadcast = true,
  theme = null,
  gridSize = null,
  customWords = undefined,
} = {}) {
  cancelCountdownTimer();
  await withWriteTransaction(async (tx) => {
    const current = await getWsConfigRow(tx);
    const isValidTheme = (t) => t === 'custom' || Boolean(WORDSEARCH_THEMES[t]);
    const nextTheme = theme ? (isValidTheme(theme) ? theme : null) : current.theme;
    if (theme && !nextTheme) {
      throw badRequest('Tema no válido. Usa museo, animales, paises, programacion o custom.');
    }

    const nextSize = gridSize ? WORDSEARCH_SIZES[Number(gridSize)]?.size : Number(current.grid_size || 10);
    if (gridSize && !nextSize) throw badRequest('Tamaño no válido. Usa 10, 12 o 15.');

    let nextCustomWords = parseStoredCustomWords(current.custom_words);
    if (customWords !== undefined) {
      nextCustomWords = validateCustomWords(customWords, nextSize);
    } else if (nextTheme === 'custom') {
      nextCustomWords = validateCustomWords(nextCustomWords, nextSize);
    }

    const now = new Date().toISOString();
    const nextSeed = `sopa-${createId().slice(0, 8)}`;

    await tx.execute('DELETE FROM wordsearch_progress');
    await clearRoomSeatsInTx('wordsearch', tx);
    await tx.execute({
      sql: `UPDATE wordsearch_config
            SET theme = ?,
                grid_size = ?,
                custom_words = ?,
                winner_player_id = NULL,
                won_at = NULL,
                round_status = 'waiting',
                round_starts_at = NULL,
                board_seed = ?,
                game_revision = game_revision + 1,
                updated_at = ?
            WHERE id = 1`,
      args: [nextTheme, nextSize, JSON.stringify(nextCustomWords), nextSeed, now],
    });
  });

  if (broadcast) gameEvents.emit('wordsearch:reset');
  return getPublicWordSearchState();
}

export async function startWordSearchRound({ countdownSeconds = WORDSEARCH_COUNTDOWN_SECONDS } = {}) {
  cancelCountdownTimer();
  const safeSeconds = Math.max(1, Math.min(30, Number(countdownSeconds) || WORDSEARCH_COUNTDOWN_SECONDS));
  const now = new Date();
  const startsAtIso = new Date(now.getTime() + safeSeconds * 1000).toISOString();

  const current = await getWsConfigRow();
  const hadWinner = Boolean(current?.winner_player_id);
  const nextSeed = hadWinner ? `sopa-${createId().slice(0, 8)}` : current.board_seed;

  await withWriteTransaction(async (tx) => {
    if (hadWinner) {
      await tx.execute('DELETE FROM wordsearch_progress');
      await clearRoomSeatsInTx('wordsearch', tx);
      await tx.execute({
        sql: `UPDATE wordsearch_config
              SET winner_player_id = NULL,
                  won_at = NULL,
                  round_status = 'countdown',
                  round_starts_at = ?,
                  board_seed = ?,
                  game_revision = game_revision + 1,
                  updated_at = ?
              WHERE id = 1`,
        args: [startsAtIso, nextSeed, now.toISOString()],
      });
    } else {
      await tx.execute({
        sql: `UPDATE wordsearch_config
              SET round_status = 'countdown',
                  round_starts_at = ?,
                  updated_at = ?
              WHERE id = 1`,
        args: [startsAtIso, now.toISOString()],
      });
    }
  });

  if (hadWinner) {
    gameEvents.emit('wordsearch:reset');
  } else {
    gameEvents.emit('wordsearch:updated');
    gameEvents.emit('wordsearch:leaderboard:changed', { immediate: true });
  }

  wsCountdownTimer = setTimeout(async () => {
    wsCountdownTimer = null;
    try {
      const activated = await withWriteLock(async () => {
        const latest = await getWsConfigRow();
        if (latest?.round_status === 'countdown' && latest?.round_starts_at === startsAtIso) {
          await getDb().execute({
            sql: `UPDATE wordsearch_config SET round_status = 'playing', updated_at = ? WHERE id = 1`,
            args: [new Date().toISOString()],
          });
          return true;
        }
        return false;
      });
      if (activated) {
        gameEvents.emit('wordsearch:updated');
        gameEvents.emit('wordsearch:leaderboard:changed', { immediate: true });
      }
    } catch (error) {
      console.error('[wordsearch] Error al activar la partida tras la cuenta regresiva:', error.message);
    }
  }, safeSeconds * 1000 + 60);
  wsCountdownTimer.unref?.();

  return getPublicWordSearchState();
}

export async function getWordSearchAdminOverview() {
  const [game, data] = await Promise.all([getPublicWordSearchState(), computeWordSearchLeaderboardData()]);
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
