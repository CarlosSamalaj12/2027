import { Router } from 'express';
import {
  getLeaderboard,
  getMe,
  getState,
  joinRoom,
  submitFoundWord,
} from '../controllers/wordsearch.controller.js';
import { optionalPlayerAuth, playerAuth } from '../middlewares/playerAuth.js';
import { rateLimit } from '../middlewares/rateLimit.js';

const router = Router();

router.get('/state', rateLimit({ prefix: 'ws-state', windowMs: 60_000, max: 3000 }), optionalPlayerAuth, getState);
router.post('/join', rateLimit({ prefix: 'ws-join', windowMs: 60_000, max: 4000 }), playerAuth, joinRoom);
router.get(
  '/leaderboard',
  rateLimit({ prefix: 'ws-lb', windowMs: 60_000, max: 4000 }),
  optionalPlayerAuth,
  getLeaderboard,
);
router.get('/me', rateLimit({ prefix: 'ws-me', windowMs: 60_000, max: 4000 }), playerAuth, getMe);
router.post('/found', rateLimit({ prefix: 'ws-found', windowMs: 60_000, max: 6000 }), playerAuth, submitFoundWord);

export default router;
