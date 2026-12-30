import { buildSession, registerPlayer } from '../services/game.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const register = asyncHandler(async (req, res) => {
  const result = await registerPlayer(req.validated);
  res.status(201).json({ ok: true, data: result });
});

export const me = asyncHandler(async (req, res) => {
  const session = await buildSession(req.player.id);
  res.json({ ok: true, data: session });
});
