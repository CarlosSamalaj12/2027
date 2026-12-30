import { getDb, withWriteLock } from '../config/database.js';

export async function logPromoClick({ linkId, playerId = null, now = new Date().toISOString() }, exec = null) {
  const run = async (db) => {
    await db.execute({
      sql: 'INSERT INTO promo_clicks (link_id, player_id, created_at) VALUES (?, ?, ?)',
      args: [linkId, playerId, now],
    });
  };
  if (exec) return run(exec);
  return withWriteLock(() => run(getDb()));
}

export async function countClicksByLink(exec = getDb()) {
  const result = await exec.execute(
    'SELECT link_id, COUNT(*) AS clicks FROM promo_clicks GROUP BY link_id',
  );
  const counts = new Map();
  for (const row of result.rows) {
    counts.set(row.link_id, Number(row.clicks || 0));
  }
  return counts;
}

export async function countAllClicks(exec = getDb()) {
  const result = await exec.execute('SELECT COUNT(*) AS total FROM promo_clicks');
  return Number(result.rows[0]?.total || 0);
}
