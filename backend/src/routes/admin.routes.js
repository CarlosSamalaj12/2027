import { Router } from 'express';
import { adminAuth } from '../middlewares/adminAuth.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { multipleImages, requireImage, requireMultipleImages, singleImage } from '../middlewares/upload.js';
import { validateBody } from '../middlewares/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  parseAdminConfigBody,
  parsePuzzleFields,
  parseTargetBody,
} from '../utils/validators.js';
import {
  checkAuth,
  cleanupInactivePlayersHandler,
  clearAllPlayersHandler,
  createPuzzleHandler,
  deleteLogo,
  deletePromoBanner,
  deletePuzzleHandler,
  memoryAddCardsHandler,
  memoryDeleteCardHandler,
  memoryDifficultyHandler,
  memoryMaxPlayersHandler,
  memoryOverviewHandler,
  memoryResetHandler,
  memoryStartHandler,
  overview,
  resetGameHandler,
  startRoundHandler,
  updateConfig,
  updatePuzzleHandler,
  updatePuzzleMaxPlayersHandler,
  updateTargetHandler,
  uploadLogo,
  uploadPromoBanner,
  wordsearchMaxPlayersHandler,
  wordsearchOverviewHandler,
  wordsearchResetHandler,
  wordsearchSettingsHandler,
  wordsearchStartHandler,
} from '../controllers/admin.controller.js';

const router = Router();

router.post(
  '/auth',
  rateLimit({ prefix: 'admin-auth', windowMs: 5 * 60_000, max: 20 }),
  adminAuth,
  checkAuth,
);

router.use(adminAuth);
router.use(rateLimit({ prefix: 'admin', windowMs: 60_000, max: 600 }));

router.get('/overview', asyncHandler(overview));

router.put('/config', validateBody(parseAdminConfigBody), asyncHandler(updateConfig));

router.put('/config/logo', singleImage, requireImage, asyncHandler(uploadLogo));
router.delete('/config/logo', asyncHandler(deleteLogo));

router.put('/config/promo-banner', singleImage, requireImage, asyncHandler(uploadPromoBanner));
router.delete('/config/promo-banner', asyncHandler(deletePromoBanner));

router.post(
  '/puzzles',
  singleImage,
  requireImage,
  validateBody((body) => parsePuzzleFields(body, { requireTitle: true })),
  asyncHandler(createPuzzleHandler),
);

router.put(
  '/puzzles/:id',
  singleImage,
  validateBody((body) => parsePuzzleFields(body, { requireTitle: false })),
  asyncHandler(updatePuzzleHandler),
);

router.delete('/puzzles/:id', asyncHandler(deletePuzzleHandler));

router.patch('/settings', validateBody(parseTargetBody), asyncHandler(updateTargetHandler));
router.patch('/puzzle/max-players', asyncHandler(updatePuzzleMaxPlayersHandler));

router.post('/reset', asyncHandler(resetGameHandler));
router.post('/start', asyncHandler(startRoundHandler));
router.post('/players/cleanup', asyncHandler(cleanupInactivePlayersHandler));
router.delete('/players', asyncHandler(clearAllPlayersHandler));

router.get('/memory/overview', asyncHandler(memoryOverviewHandler));
router.patch('/memory/difficulty', asyncHandler(memoryDifficultyHandler));
router.patch('/memory/max-players', asyncHandler(memoryMaxPlayersHandler));
router.post('/memory/start', asyncHandler(memoryStartHandler));
router.post('/memory/reset', asyncHandler(memoryResetHandler));
router.post('/memory/cards', multipleImages, requireMultipleImages, asyncHandler(memoryAddCardsHandler));
router.delete('/memory/cards/:id', asyncHandler(memoryDeleteCardHandler));

router.get('/wordsearch/overview', asyncHandler(wordsearchOverviewHandler));
router.patch('/wordsearch/settings', asyncHandler(wordsearchSettingsHandler));
router.patch('/wordsearch/max-players', asyncHandler(wordsearchMaxPlayersHandler));
router.post('/wordsearch/start', asyncHandler(wordsearchStartHandler));
router.post('/wordsearch/reset', asyncHandler(wordsearchResetHandler));

export default router;
