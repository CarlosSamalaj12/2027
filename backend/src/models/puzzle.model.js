import { getDb, withWriteLock } from '../config/database.js';

const COLUMN_MAP = Object.freeze({
  title: 'title',
  imageUrl: 'image_url',
  imageKey: 'image_key',
  width: 'width',
  height: 'height',
  sizeBytes: 'size_bytes',
  cols: 'cols',
  rows: 'rows',
  pieceCount: 'piece_count',
  position: 'position',
});

export async function listPuzzles(exec = getDb()) {
  const result = await exec.execute('SELECT * FROM puzzles ORDER BY position ASC, created_at ASC');
  return result.rows;
}

export async function findPuzzleById(id, exec = getDb()) {
  const result = await exec.execute({ sql: 'SELECT * FROM puzzles WHERE id = ?', args: [id] });
  return result.rows[0] || null;
}

export async function maxPosition(exec = getDb()) {
  const result = await exec.execute('SELECT COALESCE(MAX(position), 0) AS max_position FROM puzzles');
  return Number(result.rows[0]?.max_position || 0);
}

export async function createPuzzle(puzzle, exec = null) {
  const run = async (db) => {
    await db.execute({
      sql: `INSERT INTO puzzles
            (id, title, image_url, image_key, width, height, size_bytes, cols, rows, piece_count, position, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        puzzle.id,
        puzzle.title,
        puzzle.imageUrl,
        puzzle.imageKey,
        puzzle.width,
        puzzle.height,
        puzzle.sizeBytes,
        puzzle.cols,
        puzzle.rows,
        puzzle.pieceCount,
        puzzle.position,
        puzzle.createdAt,
        puzzle.updatedAt,
      ],
    });
    return findPuzzleById(puzzle.id, db);
  };
  if (exec) return run(exec);
  return withWriteLock(() => run(getDb()));
}

export async function updatePuzzle(id, fields, exec = null) {
  const entries = Object.entries(fields).filter(([key]) => COLUMN_MAP[key]);
  if (entries.length === 0) return findPuzzleById(id, exec || getDb());

  entries.push(['updatedAt', new Date().toISOString()]);
  const setClause = entries
    .map(([key]) => `${key === 'updatedAt' ? 'updated_at' : COLUMN_MAP[key]} = ?`)
    .join(', ');
  const args = [...entries.map(([, value]) => value ?? null), id];

  const run = async (db) => {
    await db.execute({ sql: `UPDATE puzzles SET ${setClause} WHERE id = ?`, args });
    return findPuzzleById(id, db);
  };
  if (exec) return run(exec);
  return withWriteLock(() => run(getDb()));
}

export async function deletePuzzle(id, exec = null) {
  const run = async (db) => {
    await db.execute({ sql: 'DELETE FROM puzzles WHERE id = ?', args: [id] });
  };
  if (exec) return run(exec);
  return withWriteLock(() => run(getDb()));
}

export function countPuzzles(puzzles) {
  return Array.isArray(puzzles) ? puzzles.length : 0;
}
