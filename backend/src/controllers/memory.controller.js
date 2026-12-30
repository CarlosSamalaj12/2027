import { asyncHandler } from '../utils/asyncHandler.js';
import {
  buildMemoryPlayerSession,
  getMemoryLeaderboardSnapshot,
  getPublicMemoryState,
  joinMemoryRoom,
  recordMemoryMove,
} from '../services/memory.service.js';

export const getState = asyncHandler(async (req, res) => {
  const game = await getPublicMemoryState({ playerId: req.player?.id || null });
  res.json({ ok: true, data: { game } });
});

export const joinRoom = asyncHandler(async (req, res) => {
  const result = await joinMemoryRoom(req.player.id);
  res.json({ ok: true, data: result });
});

export const getLeaderboard = asyncHandler(async (req, res) => {
  const snapshot = await getMemoryLeaderboardSnapshot({
    limit: req.query.limit,
    playerId: req.player?.id || null,
  });
  res.json({ ok: true, data: snapshot });
});

export const getMe = asyncHandler(async (req, res) => {
  const session = await buildMemoryPlayerSession(req.player.id);
  res.json({ ok: true, data: session });
});

export const submitMove = asyncHandler(async (req, res) => {
  const { pairId = null, matched = false, moves = null, elapsedMs = 0 } = req.body || {};
  const result = await recordMemoryMove(req.player.id, {
    pairId,
    matched: Boolean(matched),
    moves,
    elapsedMs,
  });
  const leaderboard = await getMemoryLeaderboardSnapshot({ playerId: req.player.id });
  res.json({ ok: true, data: { ...result, leaderboard } });
});
