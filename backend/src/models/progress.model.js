import { getDb } from '../config/database.js';

export async function getProgress(playerId, exec = getDb()) {
  const result = await exec.execute({
    sql: 'SELECT player_id, puzzle_index, placed_pieces, updated_at FROM progress WHERE player_id = ?',
    args: [playerId],
  });
  return result.rows[0] || null;
}

export async function ensureProgress(playerId, now = new Date().toISOString(), exec = getDb()) {
  await exec.execute({
    sql: `INSERT OR IGNORE INTO progress (player_id, puzzle_index, placed_pieces, updated_at)
          VALUES (?, 0, '[]', ?)`,
    args: [playerId, now],
  });
  return getProgress(playerId, exec);
}

export async function updateProgress(playerId, { puzzleIndex, placedPieces, updatedAt }, exec = getDb()) {
  await exec.execute({
    sql: `UPDATE progress
          SET puzzle_index = ?, placed_pieces = ?, updated_at = ?
          WHERE player_id = ?`,
    args: [puzzleIndex, JSON.stringify(placedPieces), updatedAt, playerId],
  });
}

export async function resetAllProgress(exec = getDb()) {
  await exec.execute('DELETE FROM progress');
}
