import { getConfig, updateConfig } from '../models/config.model.js';
import * as puzzleModel from '../models/puzzle.model.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { createId } from '../utils/crypto.js';
import { gameEvents } from '../utils/events.js';
import { createImageAsset, removeImageAsset } from './image.service.js';
import { resetGame } from './game.service.js';

export function serializeAdminPuzzle(row) {
  return {
    id: row.id,
    title: row.title,
    imageUrl: row.image_url,
    width: Number(row.width),
    height: Number(row.height),
    sizeBytes: Number(row.size_bytes),
    cols: Number(row.cols),
    rows: Number(row.rows),
    pieceCount: Number(row.piece_count),
    order: Number(row.position),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listAdminPuzzles() {
  const rows = await puzzleModel.listPuzzles();
  return rows.map(serializeAdminPuzzle);
}

export async function createPuzzle({ title, cols, rows, pieceCount, buffer, mime }) {
  if (!buffer) throw badRequest('Debes subir una imagen para la nueva obra.');

  const asset = await createImageAsset(buffer, mime, 'puzzle');
  const now = new Date().toISOString();
  const id = createId();
  const position = (await puzzleModel.maxPosition()) + 1;

  let row;
  try {
    row = await puzzleModel.createPuzzle({
      id,
      title,
      imageUrl: asset.url,
      imageKey: asset.key,
      width: asset.width,
      height: asset.height,
      sizeBytes: asset.sizeBytes,
      cols,
      rows,
      pieceCount,
      position,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    await removeImageAsset(asset.key);
    throw error;
  }

  // La primera obra activa la partida con meta 1. Las siguientes no alteran el avance.
  const config = await getConfig();
  let nextTarget = Number(config.target_puzzles || 0);
  if (nextTarget < 1) {
    nextTarget = 1;
    await updateConfig({ targetPuzzles: nextTarget });
  }

  gameEvents.emit('config:updated');

  return {
    puzzle: serializeAdminPuzzle(row),
    reset: false,
    targetPuzzles: nextTarget,
  };
}

export async function updatePuzzle(id, { title, cols, rows, pieceCount, buffer, mime } = {}) {
  const existing = await puzzleModel.findPuzzleById(id);
  if (!existing) throw notFound('La obra no existe.');

  const nextCols = cols ?? Number(existing.cols);
  const nextRows = rows ?? Number(existing.rows);
  const nextPieceCount = pieceCount ?? nextCols * nextRows;
  const gridChanged = nextCols !== Number(existing.cols) || nextRows !== Number(existing.rows);
  const hasNewImage = Boolean(buffer);

  let asset = null;
  if (hasNewImage) {
    asset = await createImageAsset(buffer, mime, 'puzzle');
  }

  const fields = {};
  if (title !== undefined) fields.title = title;
  if (gridChanged) {
    fields.cols = nextCols;
    fields.rows = nextRows;
    fields.pieceCount = nextPieceCount;
  }
  if (asset) {
    fields.imageUrl = asset.url;
    fields.imageKey = asset.key;
    fields.width = asset.width;
    fields.height = asset.height;
    fields.sizeBytes = asset.sizeBytes;
  }

  let updated;
  try {
    updated = await puzzleModel.updatePuzzle(id, fields);
  } catch (error) {
    if (asset) await removeImageAsset(asset.key);
    throw error;
  }

  if (asset && existing.image_key) {
    await removeImageAsset(existing.image_key);
  }

  const invalidatesProgress = gridChanged || hasNewImage;
  if (invalidatesProgress) {
    await resetGame({ broadcast: true });
  } else {
    await updateConfig({});
    gameEvents.emit('config:updated');
  }

  return {
    puzzle: serializeAdminPuzzle(updated),
    reset: invalidatesProgress,
  };
}

export async function deletePuzzle(id) {
  const existing = await puzzleModel.findPuzzleById(id);
  if (!existing) throw notFound('La obra no existe.');

  await puzzleModel.deletePuzzle(id);

  const config = await getConfig();
  const remaining = (await puzzleModel.listPuzzles()).length;
  const oldTarget = Number(config.target_puzzles || 0);
  const nextTarget = remaining === 0 ? 0 : Math.max(1, Math.min(oldTarget || 1, remaining));

  await updateConfig({ targetPuzzles: nextTarget });
  if (existing.image_key) await removeImageAsset(existing.image_key);

  // Al eliminar una obra cambian los índices de la secuencia: se reinicia el avance.
  await resetGame({ broadcast: true });

  return {
    deletedId: id,
    reset: true,
    targetPuzzles: nextTarget,
  };
}
