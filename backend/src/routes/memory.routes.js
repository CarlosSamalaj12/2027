import { Router } from 'express';
import { getLeaderboard, getMe, getState, joinRoom, submitMove } from '../controllers/memory.controller.js';
import { optionalPlayerAuth, playerAuth } from '../middlewares/playerAuth.js';
import { rateLimit } from '../middlewares/rateLimit.js';

const router = Router();

router.get('/state', rateLimit({ prefix: 'mem-state', windowMs: 60_000, max: 3000 }), optionalPlayerAuth, getState);
router.post('/join', rateLimit({ prefix: 'mem-join', windowMs: 60_000, max: 4000 }), playerAuth, joinRoom);
router.get(
  '/leaderboard',
  rateLimit({ prefix: 'mem-lb', windowMs: 60_000, max: 4000 }),
  optionalPlayerAuth,
  getLeaderboard,
);
router.get('/me', rateLimit({ prefix: 'mem-me', windowMs: 60_000, max: 4000 }), playerAuth, getMe);
router.post('/move', rateLimit({ prefix: 'mem-move', windowMs: 60_000, max: 6000 }), playerAuth, submitMove);

export default router;
