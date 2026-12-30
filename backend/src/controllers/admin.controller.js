import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest } from '../utils/ApiError.js';
import {
  getAdminConfig,
  removeLogo,
  removePromoBanner,
  setLogoFromUpload,
  setPromoBannerFromUpload,
  updateBrandingAndPromo,
} from '../services/config.service.js';
import {
  createPuzzle,
  deletePuzzle,
  listAdminPuzzles,
  updatePuzzle,
} from '../services/puzzle.service.js';
import {
  cleanupInactivePlayers,
  clearAllPlayers,
  getAdminStats,
  getLeaderboardSnapshot,
  resetGame,
  startRound,
  updatePuzzleMaxPlayers,
  updateTargetPuzzles,
} from '../services/game.service.js';
import {
  addMemoryCardsBatch,
  deleteMemoryCard,
  getMemoryAdminOverview,
  resetMemoryGame,
  startMemoryRound,
  updateMemoryMaxPlayers,
} from '../services/memory.service.js';
import {
  getWordSearchAdminOverview,
  resetWordSearchGame,
  startWordSearchRound,
  updateWordSearchMaxPlayers,
} from '../services/wordsearch.service.js';

export const checkAuth = (req, res) => {
  res.json({ ok: true, data: { valid: true } });
};

export const overview = asyncHandler(async (req, res) => {
  const [config, puzzles, stats, leaderboard] = await Promise.all([
    getAdminConfig(),
    listAdminPuzzles(),
    getAdminStats(),
    getLeaderboardSnapshot({ limit: 50 }),
  ]);

  res.json({
    ok: true,
    data: {
      config,
      puzzles,
      stats,
      leaderboard: { ...leaderboard, you: null },
    },
  });
});

export const updateConfig = asyncHandler(async (req, res) => {
  const config = await updateBrandingAndPromo(req.validated);
  res.json({ ok: true, data: { config } });
});

export const uploadLogo = asyncHandler(async (req, res) => {
  const config = await setLogoFromUpload(req.file.buffer, req.file.mimetype);
  res.json({ ok: true, data: { config } });
});

export const deleteLogo = asyncHandler(async (req, res) => {
  const config = await removeLogo();
  res.json({ ok: true, data: { config } });
});

export const uploadPromoBanner = asyncHandler(async (req, res) => {
  const config = await setPromoBannerFromUpload(req.file.buffer, req.file.mimetype);
  res.json({ ok: true, data: { config } });
});

export const deletePromoBanner = asyncHandler(async (req, res) => {
  const config = await removePromoBanner();
  res.json({ ok: true, data: { config } });
});

export const createPuzzleHandler = asyncHandler(async (req, res) => {
  const result = await createPuzzle({
    ...req.validated,
    buffer: req.file.buffer,
    mime: req.file.mimetype,
  });
  res.status(201).json({ ok: true, data: result });
});

export const updatePuzzleHandler = asyncHandler(async (req, res) => {
  const fields = req.validated || {};
  if (!req.file && Object.keys(fields).length === 0) {
    throw badRequest('Envía al menos un cambio (título, cuadrícula o imagen).');
  }

  const result = await updatePuzzle(req.params.id, {
    ...fields,
    buffer: req.file?.buffer,
    mime: req.file?.mimetype,
  });
  res.json({ ok: true, data: result });
});

export const deletePuzzleHandler = asyncHandler(async (req, res) => {
  const result = await deletePuzzle(req.params.id);
  res.json({ ok: true, data: result });
});

export const updateTargetHandler = asyncHandler(async (req, res) => {
  const result = await updateTargetPuzzles(req.validated);
  res.json({ ok: true, data: result });
});

export const updatePuzzleMaxPlayersHandler = asyncHandler(async (req, res) => {
  const result = await updatePuzzleMaxPlayers(req.body?.maxPlayers);
  res.json({ ok: true, data: result });
});

export const resetGameHandler = asyncHandler(async (req, res) => {
  await resetGame({ broadcast: true });
  res.json({ ok: true, data: { reset: true } });
});

export const startRoundHandler = asyncHandler(async (req, res) => {
  const result = await startRound({ countdownSeconds: 5 });
  res.json({ ok: true, data: result });
});

export const cleanupInactivePlayersHandler = asyncHandler(async (req, res) => {
  const result = await cleanupInactivePlayers();
  res.json({ ok: true, data: result });
});

export const clearAllPlayersHandler = asyncHandler(async (req, res) => {
  const result = await clearAllPlayers();
  res.json({ ok: true, data: result });
});

export const memoryOverviewHandler = asyncHandler(async (req, res) => {
  const data = await getMemoryAdminOverview();
  res.json({ ok: true, data });
});

export const memoryDifficultyHandler = asyncHandler(async (req, res) => {
  const difficulty = String(req.body?.difficulty || '').trim().toLowerCase();
  const game = await resetMemoryGame({ broadcast: true, difficulty });
  res.json({ ok: true, data: { game } });
});

export const memoryMaxPlayersHandler = asyncHandler(async (req, res) => {
  const game = await updateMemoryMaxPlayers(req.body?.maxPlayers);
  res.json({ ok: true, data: { game } });
});

export const memoryStartHandler = asyncHandler(async (req, res) => {
  const game = await startMemoryRound({ countdownSeconds: 5 });
  res.json({ ok: true, data: { game } });
});

export const memoryResetHandler = asyncHandler(async (req, res) => {
  const game = await resetMemoryGame({ broadcast: true });
  res.json({ ok: true, data: { game } });
});

export const memoryAddCardsHandler = asyncHandler(async (req, res) => {
  const result = await addMemoryCardsBatch(req.files, req.body?.title || '');
  res.status(201).json({ ok: true, data: result });
});

export const memoryDeleteCardHandler = asyncHandler(async (req, res) => {
  const result = await deleteMemoryCard(req.params.id);
  res.json({ ok: true, data: result });
});

export const wordsearchOverviewHandler = asyncHandler(async (req, res) => {
  const data = await getWordSearchAdminOverview();
  res.json({ ok: true, data });
});

export const wordsearchSettingsHandler = asyncHandler(async (req, res) => {
  const theme = req.body?.theme ? String(req.body.theme).trim().toLowerCase() : null;
  const gridSize = req.body?.gridSize ? Number(req.body.gridSize) : null;
  const customWords = req.body?.customWords !== undefined ? req.body.customWords : undefined;
  const game = await resetWordSearchGame({ broadcast: true, theme, gridSize, customWords });
  res.json({ ok: true, data: { game } });
});

export const wordsearchMaxPlayersHandler = asyncHandler(async (req, res) => {
  const game = await updateWordSearchMaxPlayers(req.body?.maxPlayers);
  res.json({ ok: true, data: { game } });
});

export const wordsearchStartHandler = asyncHandler(async (req, res) => {
  const game = await startWordSearchRound({ countdownSeconds: 5 });
  res.json({ ok: true, data: { game } });
});

export const wordsearchResetHandler = asyncHandler(async (req, res) => {
  const game = await resetWordSearchGame({ broadcast: true });
  res.json({ ok: true, data: { game } });
});
