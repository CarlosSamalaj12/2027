import { Router } from 'express';
import { getDb } from '../config/database.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import adminRoutes from './admin.routes.js';
import gameRoutes from './game.routes.js';
import memoryRoutes from './memory.routes.js';
import wordsearchRoutes from './wordsearch.routes.js';
import playerRoutes from './player.routes.js';
import promoRoutes from './promo.routes.js';

const router = Router();

router.get(
  '/health',
  asyncHandler(async (req, res) => {
    await getDb().execute('SELECT 1');
    res.json({
      ok: true,
      data: {
        status: 'ok',
        service: 'museo-puzzle-backend',
        uptimeSeconds: Math.round(process.uptime()),
      },
    });
  }),
);

router.use('/players', playerRoutes);
router.use('/game', gameRoutes);
router.use('/memory', memoryRoutes);
router.use('/wordsearch', wordsearchRoutes);
router.use('/promo', promoRoutes);
router.use('/admin', adminRoutes);

export default router;
