import { WebSocketServer, WebSocket } from 'ws';
import { gameEvents } from '../utils/events.js';
import { ApiError } from '../utils/ApiError.js';
import { parseSnapBody } from '../utils/validators.js';
import * as gameService from './game.service.js';
import * as memoryService from './memory.service.js';
import * as wordsearchService from './wordsearch.service.js';
import {
  markPlayerActive,
  markSocketConnected,
  markSocketDisconnected,
} from './presence.service.js';
import { getRoomSeatIds } from './seat.service.js';

const MIN_TICK_INTERVAL_MS = 600;
const FAST_TICK_COALESCE_MS = 120;
const BROADCAST_TOP = gameService.LEADERBOARD_TOP;
const HEARTBEAT_MS = 30_000;

let wss = null;
let heartbeat = null;
let upgradeHandler = null;
let activeServer = null;

/**
 * Planificador coalescente anti-tormenta:
 * - Si llegan 60 conexiones o jugadas en el mismo instante, las agrupa en 1 o 2 lecturas DB.
 * - Garantiza un solo broadcast en vuelo por sala; si llegan nuevos cambios durante el vuelo,
 *   programa un único reenvío al terminar.
 */
function createTickScheduler(sendFn, label) {
  let timer = null;
  let scheduledAt = 0;
  let lastRunAt = 0;
  let inFlight = false;
  let rerunPending = false;
  let rerunImmediate = false;

  const trigger = () => {
    timer = null;
    scheduledAt = 0;
    if (!wss) return;
    if (inFlight) {
      rerunPending = true;
      return;
    }
    inFlight = true;
    lastRunAt = Date.now();
    Promise.resolve()
      .then(() => sendFn())
      .catch((error) => console.error(`[ws] Error al emitir ${label}:`, error.message))
      .finally(() => {
        inFlight = false;
        if (rerunPending && wss) {
          const nextImmediate = rerunImmediate;
          rerunPending = false;
          rerunImmediate = false;
          enqueue(nextImmediate);
        }
      });
  };

  function enqueue(immediate = false) {
    if (!wss) return;
    if (inFlight) {
      rerunPending = true;
      if (immediate) rerunImmediate = true;
      return;
    }

    const now = Date.now();
    const minInterval = immediate ? FAST_TICK_COALESCE_MS : MIN_TICK_INTERVAL_MS;
    const wait = immediate
      ? Math.max(FAST_TICK_COALESCE_MS, minInterval - (now - lastRunAt))
      : Math.max(0, minInterval - (now - lastRunAt));
    const targetAt = now + wait;

    if (timer) {
      // Si ya había un timer programado más tarde y ahora llegó un evento inmediato, acortamos.
      if (immediate && targetAt < scheduledAt - 30) {
        clearTimeout(timer);
        timer = setTimeout(trigger, wait);
        scheduledAt = targetAt;
      }
      return;
    }

    scheduledAt = targetAt;
    timer = setTimeout(trigger, wait);
  }

  function cancel() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    scheduledAt = 0;
    rerunPending = false;
    rerunImmediate = false;
  }

  return { enqueue, cancel };
}

const puzzleTick = createTickScheduler(() => sendLeaderboardTick(), 'leaderboard');
const memoryTick = createTickScheduler(() => sendMemoryLeaderboardTick(), 'leaderboard memoria');
const wordSearchTick = createTickScheduler(() => sendWordSearchLeaderboardTick(), 'leaderboard sopa');

const playerSockets = new Map();
const viewerSockets = new Set();
const memoryPlayerSockets = new Map();
const memoryViewerSockets = new Set();
const wsPlayerSockets = new Map();
const wsViewerSockets = new Set();

function safeSend(ws, payload) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(typeof payload === 'string' ? payload : JSON.stringify(payload));
  } catch {
    // El cierre del socket se gestiona en su evento "close".
  }
}

function allowMessage(ws) {
  const now = Date.now();
  if (!ws.bucket) ws.bucket = { tokens: 30, last: now };
  const elapsed = now - ws.bucket.last;
  ws.bucket.tokens = Math.min(30, ws.bucket.tokens + (elapsed / 1000) * 15);
  ws.bucket.last = now;
  if (ws.bucket.tokens < 1) return false;
  ws.bucket.tokens -= 1;
  return true;
}

function getPlayerMapForChannel(channel) {
  if (channel === 'memory') return memoryPlayerSockets;
  if (channel === 'wordsearch') return wsPlayerSockets;
  return playerSockets;
}

function cleanupSocket(ws) {
  if (ws.playerId) {
    const map = getPlayerMapForChannel(ws.channel);
    const sockets = map.get(ws.playerId);
    if (sockets && sockets.delete(ws)) {
      markSocketDisconnected(ws.playerId);
      if (sockets.size === 0) {
        map.delete(ws.playerId);
        if (ws.channel === 'memory') enqueueMemoryTick(true);
        else if (ws.channel === 'wordsearch') enqueueWordSearchTick(true);
        else enqueueTick(true);
      }
    }
  }
  viewerSockets.delete(ws);
  memoryViewerSockets.delete(ws);
  wsViewerSockets.delete(ws);
}

function addPlayerSocket(playerId, ws) {
  const map = getPlayerMapForChannel(ws.channel);
  let sockets = map.get(playerId);
  const wasOffline = !sockets || sockets.size === 0;
  if (!sockets) {
    sockets = new Set();
    map.set(playerId, sockets);
  }
  sockets.add(ws);
  markSocketConnected(playerId);
  return wasOffline;
}

function enqueueTick(immediate = false) {
  puzzleTick.enqueue(immediate);
}

async function sendLeaderboardTick() {
  if (!wss) return;

  const data = await gameService.getBroadcastLeaderboard(BROADCAST_TOP);
  const base = {
    type: 'leaderboard_tick',
    top: data.top,
    totalPlayers: data.totalPlayers,
    onlineCount: data.onlineCount,
    registeredCount: data.registeredCount,
    finishedCount: data.finishedCount,
    winner: data.winner,
    revision: data.revision,
    generatedAt: data.generatedAt,
  };

  const viewerPayload = JSON.stringify({ ...base, you: null });
  for (const ws of viewerSockets) safeSend(ws, viewerPayload);

  for (const [playerId, sockets] of playerSockets) {
    const payload = JSON.stringify({
      ...base,
      you: data.byPlayerId.get(playerId) || null,
    });
    for (const ws of sockets) safeSend(ws, payload);
  }
}

async function broadcastGameReset() {
  if (!wss) return;
  try {
    const [game, data] = await Promise.all([
      gameService.getPublicGameState(),
      gameService.getBroadcastLeaderboard(BROADCAST_TOP),
    ]);
    const base = {
      type: 'game_reset',
      game,
      leaderboard: {
        top: data.top,
        totalPlayers: data.totalPlayers,
        onlineCount: data.onlineCount,
        registeredCount: data.registeredCount,
        finishedCount: data.finishedCount,
        winner: data.winner,
        revision: data.revision,
        generatedAt: data.generatedAt,
      },
    };
    for (const ws of viewerSockets) {
      safeSend(ws, { ...base, leaderboard: { ...base.leaderboard, you: null } });
    }
    for (const [playerId, sockets] of playerSockets) {
      const payload = JSON.stringify({
        ...base,
        leaderboard: { ...base.leaderboard, you: data.byPlayerId.get(playerId) || null },
      });
      for (const ws of sockets) safeSend(ws, payload);
    }
  } catch (error) {
    console.error('[ws] Error al emitir game_reset:', error.message);
  }
}

async function broadcastConfigUpdated() {
  if (!wss) return;
  try {
    const [game, seatIds] = await Promise.all([
      gameService.getPublicGameState(),
      getRoomSeatIds('puzzle'),
    ]);
    const viewerPayload = JSON.stringify({ type: 'config_updated', game });
    for (const ws of viewerSockets) safeSend(ws, viewerPayload);
    for (const [playerId, sockets] of playerSockets) {
      const payload = JSON.stringify({
        type: 'config_updated',
        game: { ...game, hasSeat: seatIds.has(playerId) },
      });
      for (const ws of sockets) safeSend(ws, payload);
    }
  } catch (error) {
    console.error('[ws] Error al emitir config_updated:', error.message);
  }
}

function broadcastGameFinished(winner) {
  if (!wss) return;
  const payload = JSON.stringify({ type: 'game_over', winner });
  for (const ws of viewerSockets) safeSend(ws, payload);
  for (const sockets of playerSockets.values()) {
    for (const ws of sockets) safeSend(ws, payload);
  }
}

function enqueueMemoryTick(immediate = false) {
  memoryTick.enqueue(immediate);
}

async function sendMemoryLeaderboardTick() {
  if (!wss) return;
  const data = await memoryService.getBroadcastMemoryLeaderboard(30);
  const base = {
    type: 'leaderboard_tick',
    top: data.top,
    totalPlayers: data.totalPlayers,
    onlineCount: data.onlineCount,
    registeredCount: data.registeredCount,
    finishedCount: data.finishedCount,
    winner: data.winner,
    revision: data.revision,
    generatedAt: data.generatedAt,
  };
  const viewerPayload = JSON.stringify({ ...base, you: null });
  for (const ws of memoryViewerSockets) safeSend(ws, viewerPayload);
  for (const [playerId, sockets] of memoryPlayerSockets) {
    const payload = JSON.stringify({ ...base, you: data.byPlayerId.get(playerId) || null });
    for (const ws of sockets) safeSend(ws, payload);
  }
}

async function broadcastMemoryUpdated() {
  if (!wss) return;
  try {
    const [game, seatIds] = await Promise.all([
      memoryService.getPublicMemoryState(),
      getRoomSeatIds('memory'),
    ]);
    const viewerPayload = JSON.stringify({ type: 'config_updated', game });
    for (const ws of memoryViewerSockets) safeSend(ws, viewerPayload);
    for (const [playerId, sockets] of memoryPlayerSockets) {
      const payload = JSON.stringify({
        type: 'config_updated',
        game: { ...game, hasSeat: seatIds.has(playerId) },
      });
      for (const ws of sockets) safeSend(ws, payload);
    }
  } catch (error) {
    console.error('[ws] Error al emitir memory config_updated:', error.message);
  }
}

async function broadcastMemoryReset() {
  if (!wss) return;
  try {
    const [game, data] = await Promise.all([
      memoryService.getPublicMemoryState(),
      memoryService.getBroadcastMemoryLeaderboard(30),
    ]);
    const base = {
      type: 'game_reset',
      game,
      leaderboard: {
        top: data.top,
        totalPlayers: data.totalPlayers,
        onlineCount: data.onlineCount,
        registeredCount: data.registeredCount,
        finishedCount: data.finishedCount,
        winner: data.winner,
        revision: data.revision,
        generatedAt: data.generatedAt,
      },
    };
    for (const ws of memoryViewerSockets) {
      safeSend(ws, { ...base, leaderboard: { ...base.leaderboard, you: null } });
    }
    for (const [playerId, sockets] of memoryPlayerSockets) {
      const payload = JSON.stringify({
        ...base,
        leaderboard: { ...base.leaderboard, you: data.byPlayerId.get(playerId) || null },
      });
      for (const ws of sockets) safeSend(ws, payload);
    }
  } catch (error) {
    console.error('[ws] Error al emitir memory game_reset:', error.message);
  }
}

function broadcastMemoryFinished(winner) {
  if (!wss) return;
  const payload = JSON.stringify({ type: 'game_over', winner });
  for (const ws of memoryViewerSockets) safeSend(ws, payload);
  for (const sockets of memoryPlayerSockets.values()) {
    for (const ws of sockets) safeSend(ws, payload);
  }
}

function enqueueWordSearchTick(immediate = false) {
  wordSearchTick.enqueue(immediate);
}

async function sendWordSearchLeaderboardTick() {
  if (!wss) return;
  const data = await wordsearchService.getBroadcastWordSearchLeaderboard(30);
  const base = {
    type: 'leaderboard_tick',
    top: data.top,
    totalPlayers: data.totalPlayers,
    onlineCount: data.onlineCount,
    registeredCount: data.registeredCount,
    finishedCount: data.finishedCount,
    winner: data.winner,
    revision: data.revision,
    generatedAt: data.generatedAt,
  };
  const viewerPayload = JSON.stringify({ ...base, you: null });
  for (const ws of wsViewerSockets) safeSend(ws, viewerPayload);
  for (const [playerId, sockets] of wsPlayerSockets) {
    const payload = JSON.stringify({ ...base, you: data.byPlayerId.get(playerId) || null });
    for (const ws of sockets) safeSend(ws, payload);
  }
}

async function broadcastWordSearchUpdated() {
  if (!wss) return;
  try {
    const [game, seatIds] = await Promise.all([
      wordsearchService.getPublicWordSearchState(),
      getRoomSeatIds('wordsearch'),
    ]);
    const viewerPayload = JSON.stringify({ type: 'config_updated', game });
    for (const ws of wsViewerSockets) safeSend(ws, viewerPayload);
    for (const [playerId, sockets] of wsPlayerSockets) {
      const payload = JSON.stringify({
        type: 'config_updated',
        game: { ...game, hasSeat: seatIds.has(playerId) },
      });
      for (const ws of sockets) safeSend(ws, payload);
    }
  } catch (error) {
    console.error('[ws] Error al emitir wordsearch config_updated:', error.message);
  }
}

async function broadcastWordSearchReset() {
  if (!wss) return;
  try {
    const [game, data] = await Promise.all([
      wordsearchService.getPublicWordSearchState(),
      wordsearchService.getBroadcastWordSearchLeaderboard(30),
    ]);
    const base = {
      type: 'game_reset',
      game,
      leaderboard: {
        top: data.top,
        totalPlayers: data.totalPlayers,
        onlineCount: data.onlineCount,
        registeredCount: data.registeredCount,
        finishedCount: data.finishedCount,
        winner: data.winner,
        revision: data.revision,
        generatedAt: data.generatedAt,
      },
    };
    for (const ws of wsViewerSockets) {
      safeSend(ws, { ...base, leaderboard: { ...base.leaderboard, you: null } });
    }
    for (const [playerId, sockets] of wsPlayerSockets) {
      const payload = JSON.stringify({
        ...base,
        leaderboard: { ...base.leaderboard, you: data.byPlayerId.get(playerId) || null },
      });
      for (const ws of sockets) safeSend(ws, payload);
    }
  } catch (error) {
    console.error('[ws] Error al emitir wordsearch game_reset:', error.message);
  }
}

function broadcastWordSearchFinished(winner) {
  if (!wss) return;
  const payload = JSON.stringify({ type: 'game_over', winner });
  for (const ws of wsViewerSockets) safeSend(ws, payload);
  for (const sockets of wsPlayerSockets.values()) {
    for (const ws of sockets) safeSend(ws, payload);
  }
}

async function sendFreshSession(ws) {
  if (ws.channel === 'wordsearch') {
    if (ws.role === 'viewer') {
      const session = await wordsearchService.buildWordSearchViewerSession();
      safeSend(ws, { type: 'session', ...session });
    } else if (ws.role === 'player' && ws.playerId) {
      const session = await wordsearchService.buildWordSearchPlayerSession(ws.playerId);
      safeSend(ws, { type: 'session', ...session });
    }
    return;
  }
  if (ws.channel === 'memory') {
    if (ws.role === 'viewer') {
      const session = await memoryService.buildMemoryViewerSession();
      safeSend(ws, { type: 'session', ...session });
    } else if (ws.role === 'player' && ws.playerId) {
      const session = await memoryService.buildMemoryPlayerSession(ws.playerId);
      safeSend(ws, { type: 'session', ...session });
    }
    return;
  }
  if (ws.role === 'viewer') {
    const session = await gameService.buildViewerSession();
    safeSend(ws, { type: 'session', ...session });
  } else if (ws.role === 'player' && ws.playerId) {
    const session = await gameService.buildSession(ws.playerId);
    safeSend(ws, { type: 'session', ...session });
  }
}

async function handleSnap(ws, message) {
  const rawReqId =
    typeof message.reqId === 'string' || typeof message.reqId === 'number'
      ? String(message.reqId).slice(0, 60)
      : null;

  let parsed;
  try {
    parsed = parseSnapBody(message);
  } catch (error) {
    safeSend(ws, {
      type: 'snap_ack',
      ok: false,
      reason: 'invalid_request',
      reqId: rawReqId,
      pieceIndex: message.pieceIndex ?? null,
      requestedPuzzleIndex: message.puzzleIndex ?? null,
      progress: null,
      puzzleCompleted: false,
      gameCompleted: false,
      newWinner: false,
      winner: null,
      message: error.message,
    });
    return;
  }

  try {
    const result = await gameService.snapPiece(ws.playerId, {
      puzzleIndex: parsed.puzzleIndex,
      pieceIndex: parsed.pieceIndex,
    });
    safeSend(ws, { type: 'snap_ack', reqId: parsed.reqId, ...result });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === 'UNAUTHORIZED') {
        ws.close(4001, 'unauthorized');
        return;
      }
      safeSend(ws, {
        type: 'snap_ack',
        ok: false,
        reason: error.code === 'GAME_NOT_READY' ? 'not_ready' : 'rejected',
        reqId: parsed.reqId,
        pieceIndex: parsed.pieceIndex,
        requestedPuzzleIndex: parsed.puzzleIndex,
        progress: null,
        puzzleCompleted: false,
        gameCompleted: false,
        newWinner: false,
        winner: null,
        message: error.message,
      });
      return;
    }

    console.error('[ws] Error al procesar encaje:', error);
    safeSend(ws, {
      type: 'snap_ack',
      ok: false,
      reason: 'server_error',
      reqId: parsed.reqId,
      pieceIndex: parsed.pieceIndex,
      requestedPuzzleIndex: parsed.puzzleIndex,
      progress: null,
      puzzleCompleted: false,
      gameCompleted: false,
      newWinner: false,
      winner: null,
    });
  }
}

async function handleMessage(ws, raw) {
  if (!ws.role) return;
  if (!allowMessage(ws)) {
    safeSend(ws, {
      type: 'error',
      code: 'RATE_LIMITED',
      message: 'Demasiadas acciones seguidas. Espera un instante.',
    });
    return;
  }

  let message;
  try {
    message = JSON.parse(raw);
  } catch {
    return;
  }
  if (!message || typeof message !== 'object') return;

  switch (message.type) {
    case 'ping':
      safeSend(ws, { type: 'pong', at: Date.now() });
      break;
    case 'sync':
      try {
        await sendFreshSession(ws);
      } catch (error) {
        console.error('[ws] Error al sincronizar sesión:', error.message);
      }
      break;
    case 'snap':
      if (ws.role !== 'player' || !ws.playerId) {
        safeSend(ws, { type: 'error', code: 'FORBIDDEN', message: 'Solo los invitados pueden encajar piezas.' });
        return;
      }
      await handleSnap(ws, message);
      break;
    default:
      break;
  }
}

async function handleConnection(ws, request) {
  ws.isAlive = true;
  ws.role = null;
  ws.playerId = null;
  ws.bucket = null;

  ws.on('pong', () => {
    ws.isAlive = true;
    if (ws.playerId) markPlayerActive(ws.playerId);
  });
  ws.on('close', () => cleanupSocket(ws));
  ws.on('error', () => cleanupSocket(ws));
  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    handleMessage(ws, data.toString()).catch((error) => {
      console.error('[ws] Error en mensaje:', error.message);
    });
  });

  let url;
  try {
    url = new URL(request.url, 'http://localhost');
  } catch {
    ws.close(4000, 'bad_request');
    return;
  }

  const token = url.searchParams.get('token');
  const role = url.searchParams.get('role');
  const rawGame = url.searchParams.get('game');
  const gameChannel =
    rawGame === 'memory' ? 'memory' : rawGame === 'wordsearch' ? 'wordsearch' : 'puzzle';
  ws.channel = gameChannel;

  try {
    if (token) {
      const player = await gameService.authenticateToken(token);
      ws.role = 'player';
      ws.playerId = player.id;
      const wasOffline = addPlayerSocket(player.id, ws);
      if (ws.readyState !== WebSocket.OPEN) {
        cleanupSocket(ws);
        return;
      }
      const session =
        gameChannel === 'memory'
          ? await memoryService.buildMemoryPlayerSession(player.id)
          : gameChannel === 'wordsearch'
            ? await wordsearchService.buildWordSearchPlayerSession(player.id)
            : await gameService.buildSession(player.id);
      safeSend(ws, { type: 'session', ...session });
      if (wasOffline) {
        if (gameChannel === 'memory') enqueueMemoryTick(true);
        else if (gameChannel === 'wordsearch') enqueueWordSearchTick(true);
        else enqueueTick(true);
      }
      return;
    }

    if (role === 'viewer') {
      ws.role = 'viewer';
      if (gameChannel === 'memory') memoryViewerSockets.add(ws);
      else if (gameChannel === 'wordsearch') wsViewerSockets.add(ws);
      else viewerSockets.add(ws);
      if (ws.readyState !== WebSocket.OPEN) {
        cleanupSocket(ws);
        return;
      }
      const session =
        gameChannel === 'memory'
          ? await memoryService.buildMemoryViewerSession()
          : gameChannel === 'wordsearch'
            ? await wordsearchService.buildWordSearchViewerSession()
            : await gameService.buildViewerSession();
      safeSend(ws, { type: 'session', ...session });
      return;
    }

    ws.close(4001, 'unauthorized');
  } catch (error) {
    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
      ws.close(4001, 'unauthorized');
    }
    cleanupSocket(ws);
  }
}

gameEvents.on('leaderboard:changed', ({ immediate } = {}) => {
  enqueueTick(Boolean(immediate));
});
gameEvents.on('game:finished', ({ winner } = {}) => {
  broadcastGameFinished(winner);
});
gameEvents.on('game:reset', () => {
  broadcastGameReset();
});
gameEvents.on('config:updated', () => {
  broadcastConfigUpdated();
  broadcastMemoryUpdated();
  broadcastWordSearchUpdated();
});
gameEvents.on('memory:leaderboard:changed', ({ immediate } = {}) => {
  enqueueMemoryTick(Boolean(immediate));
});
gameEvents.on('memory:updated', () => {
  broadcastMemoryUpdated();
});
gameEvents.on('memory:reset', () => {
  broadcastMemoryReset();
});
gameEvents.on('memory:finished', ({ winner } = {}) => {
  broadcastMemoryFinished(winner);
});
gameEvents.on('wordsearch:leaderboard:changed', ({ immediate } = {}) => {
  enqueueWordSearchTick(Boolean(immediate));
});
gameEvents.on('wordsearch:updated', () => {
  broadcastWordSearchUpdated();
});
gameEvents.on('wordsearch:reset', () => {
  broadcastWordSearchReset();
});
gameEvents.on('wordsearch:finished', ({ winner } = {}) => {
  broadcastWordSearchFinished(winner);
});
gameEvents.on('players:cleared', () => {
  for (const map of [playerSockets, memoryPlayerSockets, wsPlayerSockets]) {
    for (const sockets of map.values()) {
      for (const ws of sockets) {
        try {
          ws.close(4001, 'unauthorized');
        } catch {
          // Sin efecto.
        }
      }
    }
    map.clear();
  }
});

/**
 * Acopla WebSocket al servidor HTTP en la ruta /ws.
 * Invitado: /ws?token=... | Pantalla TV y admin: /ws?role=viewer
 */
export function attachRealtime(server) {
  const instance = new WebSocketServer({
    noServer: true,
    maxPayload: 4096,
    perMessageDeflate: false,
  });

  wss = instance;
  activeServer = server;

  upgradeHandler = (request, socket, head) => {
    let url;
    try {
      url = new URL(request.url, 'http://localhost');
    } catch {
      socket.destroy();
      return;
    }
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }
    instance.handleUpgrade(request, socket, head, (ws) => {
      instance.emit('connection', ws, request);
    });
  };

  server.on('upgrade', upgradeHandler);
  instance.on('connection', (ws, request) => {
    handleConnection(ws, request).catch((error) => {
      console.error('[ws] Error de conexión:', error.message);
      try {
        ws.close(1011, 'server_error');
      } catch {
        // Sin efecto.
      }
    });
  });

  heartbeat = setInterval(() => {
    for (const ws of instance.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {
        // El siguiente ciclo lo termina si no responde.
      }
    }
  }, HEARTBEAT_MS);
  heartbeat.unref?.();

  return {
    close() {
      if (heartbeat) clearInterval(heartbeat);
      heartbeat = null;
      puzzleTick.cancel();
      memoryTick.cancel();
      wordSearchTick.cancel();
      if (activeServer && upgradeHandler) activeServer.off('upgrade', upgradeHandler);
      upgradeHandler = null;
      activeServer = null;
      for (const ws of instance.clients) {
        try {
          ws.terminate();
        } catch {
          // Sin efecto.
        }
      }
      playerSockets.clear();
      viewerSockets.clear();
      memoryPlayerSockets.clear();
      memoryViewerSockets.clear();
      wsPlayerSockets.clear();
      wsViewerSockets.clear();
      instance.close();
      if (wss === instance) wss = null;
    },
  };
}
