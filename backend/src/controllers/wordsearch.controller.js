import { asyncHandler } from '../utils/asyncHandler.js';
import {
  buildWordSearchPlayerSession,
  getPublicWordSearchState,
  getWordSearchLeaderboardSnapshot,
  joinWordSearchRoom,
  recordWordSearchFind,
} from '../services/wordsearch.service.js';

export const getState = asyncHandler(async (req, res) => {
  const game = await getPublicWordSearchState({ playerId: req.player?.id || null });
  res.json({ ok: true, data: { game } });
});

export const joinRoom = asyncHandler(async (req, res) => {
  const result = await joinWordSearchRoom(req.player.id);
  res.json({ ok: true, data: result });
});

export const getLeaderboard = asyncHandler(async (req, res) => {
  const snapshot = await getWordSearchLeaderboardSnapshot({
    limit: req.query.limit,
    playerId: req.player?.id || null,
  });
  res.json({ ok: true, data: snapshot });
});

export const getMe = asyncHandler(async (req, res) => {
  const session = await buildWordSearchPlayerSession(req.player.id);
  res.json({ ok: true, data: session });
});

export const submitFoundWord = asyncHandler(async (req, res) => {
  const { word, hintsUsed = 0, elapsedMs = 0 } = req.body || {};
  const result = await recordWordSearchFind(req.player.id, { word, hintsUsed, elapsedMs });
  const leaderboard = await getWordSearchLeaderboardSnapshot({ playerId: req.player.id });
  res.json({ ok: true, data: { ...result, leaderboard } });
});
