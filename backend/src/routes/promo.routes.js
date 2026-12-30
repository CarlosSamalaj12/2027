import { Router } from 'express';
import { redirectToPromoLink } from '../controllers/promo.controller.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get(
  '/click/:linkId',
  rateLimit({ prefix: 'promo-click', windowMs: 60_000, max: 1500 }),
  asyncHandler(redirectToPromoLink),
);

export default router;
