import { getDb, withWriteLock } from '../config/database.js';

const COLUMN_MAP = Object.freeze({
  eventName: 'event_name',
  eventSubtitle: 'event_subtitle',
  logoUrl: 'logo_url',
  logoKey: 'logo_key',
  promoTitle: 'promo_title',
  promoText: 'promo_text',
  promoBannerUrl: 'promo_banner_url',
  promoBannerKey: 'promo_banner_key',
  promoLinks: 'promo_links',
  targetPuzzles: 'target_puzzles',
  winnerPlayerId: 'winner_player_id',
  wonAt: 'won_at',
  roundStatus: 'round_status',
  roundStartsAt: 'round_starts_at',
  maxPlayers: 'max_players',
});

export async function getConfig(exec = getDb()) {
  const result = await exec.execute('SELECT * FROM config WHERE id = 1');
  return result.rows[0] || null;
}

/**
 * Actualiza solo campos permitidos. Los valores deben venir ya validados por los servicios.
 */
export async function updateConfig(fields, exec = null) {
  const entries = Object.entries(fields).filter(([key]) => COLUMN_MAP[key]);
  entries.push(['updatedAt', new Date().toISOString()]);

  const setClause = entries
    .map(([key]) => `${key === 'updatedAt' ? 'updated_at' : COLUMN_MAP[key]} = ?`)
    .join(', ');
  const args = entries.map(([, value]) => value ?? null);

  const run = async (db) => {
    await db.execute({
      sql: `UPDATE config SET ${setClause} WHERE id = 1`,
      args,
    });
    return getConfig(db);
  };

  if (exec) return run(exec);
  return withWriteLock(() => run(getDb()));
}
