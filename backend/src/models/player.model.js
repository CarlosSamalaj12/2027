import { getDb, withWriteLock } from '../config/database.js';

export async function createPlayer({ id, nombre, apellido, tokenHash, now }, exec = getDb()) {
  await exec.execute({
    sql: `INSERT INTO players (id, nombre, apellido, token_hash, created_at, last_seen_at)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [id, nombre, apellido, tokenHash, now, now],
  });
  return findById(id, exec);
}

export async function findById(id, exec = getDb()) {
  const result = await exec.execute({
    sql: 'SELECT id, nombre, apellido, created_at, last_seen_at FROM players WHERE id = ?',
    args: [id],
  });
  return result.rows[0] || null;
}

export async function findByTokenHash(tokenHash, exec = getDb()) {
  const result = await exec.execute({
    sql: 'SELECT id, nombre, apellido, created_at, last_seen_at FROM players WHERE token_hash = ?',
    args: [tokenHash],
  });
  return result.rows[0] || null;
}

export async function touchLastSeen(id, now = new Date().toISOString(), exec = null) {
  const run = async (db) => {
    await db.execute({
      sql: 'UPDATE players SET last_seen_at = ? WHERE id = ?',
      args: [now, id],
    });
  };
  if (exec) return run(exec);
  return withWriteLock(() => run(getDb()));
}

export async function countPlayers(exec = getDb()) {
  const result = await exec.execute('SELECT COUNT(*) AS total FROM players');
  return Number(result.rows[0]?.total || 0);
}

export async function deletePlayersByIds(ids, exec = getDb()) {
  if (!Array.isArray(ids) || ids.length === 0) return 0;
  const placeholders = ids.map(() => '?').join(', ');
  await exec.execute({
    sql: `DELETE FROM progress WHERE player_id IN (${placeholders})`,
    args: ids,
  });
  await exec.execute({
    sql: `DELETE FROM memory_progress WHERE player_id IN (${placeholders})`,
    args: ids,
  });
  await exec.execute({
    sql: `DELETE FROM wordsearch_progress WHERE player_id IN (${placeholders})`,
    args: ids,
  });
  await exec.execute({
    sql: `DELETE FROM round_participants WHERE player_id IN (${placeholders})`,
    args: ids,
  });
  const res = await exec.execute({
    sql: `DELETE FROM players WHERE id IN (${placeholders})`,
    args: ids,
  });
  return Number(res.rowsAffected || 0);
}

export async function deleteAllPlayers(exec = getDb()) {
  await exec.execute('DELETE FROM progress');
  await exec.execute('DELETE FROM memory_progress');
  await exec.execute('DELETE FROM wordsearch_progress');
  await exec.execute('DELETE FROM round_participants');
  const res = await exec.execute('DELETE FROM players');
  return Number(res.rowsAffected || 0);
}

/**
 * Jugadores con su progreso actual (LEFT JOIN para incluir a quienes aún no han jugado).
 */
export async function listWithProgress(exec = getDb()) {
  const result = await exec.execute(`
    SELECT
      p.id,
      p.nombre,
      p.apellido,
      p.created_at,
      p.last_seen_at,
      pr.puzzle_index,
      pr.placed_pieces,
      pr.updated_at AS progress_updated_at
    FROM players p
    LEFT JOIN progress pr ON pr.player_id = p.id
    ORDER BY p.created_at ASC
  `);
  return result.rows;
}
