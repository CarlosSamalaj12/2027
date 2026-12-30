import { Router } from 'express';
import { me, register } from '../controllers/player.controller.js';
import { playerAuth } from '../middlewares/playerAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { parseRegisterBody } from '../utils/validators.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post(
  '/register',
  rateLimit({ prefix: 'register', windowMs: 10 * 60_000, max: 2000 }),
  validateBody(parseRegisterBody),
  asyncHandler(register),
);

router.get(
  '/me',
  rateLimit({ prefix: 'me', windowMs: 60_000, max: 4000 }),
  playerAuth,
  asyncHandler(me),
);

export default router;
