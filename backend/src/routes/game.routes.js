import { Router } from 'express';
import { getLeaderboard, getState, joinRoom, snap } from '../controllers/game.controller.js';
import { optionalPlayerAuth, playerAuth } from '../middlewares/playerAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { parseSnapBody } from '../utils/validators.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get(
  '/state',
  rateLimit({ prefix: 'state', windowMs: 60_000, max: 3000 }),
  optionalPlayerAuth,
  asyncHandler(getState),
);

router.post(
  '/join',
  rateLimit({ prefix: 'puzzle-join', windowMs: 60_000, max: 4000 }),
  playerAuth,
  asyncHandler(joinRoom),
);

router.get(
  '/leaderboard',
  rateLimit({ prefix: 'leaderboard', windowMs: 60_000, max: 4000 }),
  optionalPlayerAuth,
  asyncHandler(getLeaderboard),
);

router.post(
  '/snap',
  rateLimit({ prefix: 'snap', windowMs: 60_000, max: 6000 }),
  playerAuth,
  validateBody(parseSnapBody),
  asyncHandler(snap),
);

export default router;
