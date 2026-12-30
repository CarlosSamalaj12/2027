import {
  getLeaderboardSnapshot,
  getPublicGameState,
  joinPuzzleRoom,
  snapPiece,
} from '../services/game.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getState = asyncHandler(async (req, res) => {
  const game = await getPublicGameState({ playerId: req.player?.id || null });
  res.json({ ok: true, data: { game } });
});

export const joinRoom = asyncHandler(async (req, res) => {
  const result = await joinPuzzleRoom(req.player.id);
  res.json({ ok: true, data: result });
});

export const getLeaderboard = asyncHandler(async (req, res) => {
  const rawLimit = Number(req.query.limit);
  const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 10;
  const snapshot = await getLeaderboardSnapshot({
    limit,
    playerId: req.player?.id || null,
  });
  res.json({ ok: true, data: snapshot });
});

/**
 * Fallback HTTP para redes que bloquean WebSocket. Usa exactamente el mismo servicio atómico.
 */
export const snap = asyncHandler(async (req, res) => {
  const { puzzleIndex, pieceIndex, reqId } = req.validated;
  const result = await snapPiece(req.player.id, { puzzleIndex, pieceIndex });
  res.json({ ok: true, data: { ...result, reqId } });
});
