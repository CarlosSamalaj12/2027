import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { env } from './env.js';

let client = null;
let readyPromise = null;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    event_name TEXT NOT NULL DEFAULT 'La Noche del Museo',
    event_subtitle TEXT NOT NULL DEFAULT 'Una velada de arte, ingenio y buena compañía',
    logo_url TEXT,
    logo_key TEXT,
    promo_title TEXT NOT NULL DEFAULT 'Una noche para recordar',
    promo_text TEXT NOT NULL DEFAULT 'Disfruta de los espacios y experiencias que el hotel preparó para esta noche.',
    promo_banner_url TEXT,
    promo_banner_key TEXT,
    promo_links TEXT NOT NULL DEFAULT '[]',
    target_puzzles INTEGER NOT NULL DEFAULT 0,
    winner_player_id TEXT,
    won_at TEXT,
    round_status TEXT NOT NULL DEFAULT 'waiting',
    round_starts_at TEXT,
    max_players INTEGER NOT NULL DEFAULT 0,
    game_revision INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS puzzles (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    image_url TEXT NOT NULL,
    image_key TEXT NOT NULL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    size_bytes INTEGER NOT NULL,
    cols INTEGER NOT NULL,
    rows INTEGER NOT NULL,
    piece_count INTEGER NOT NULL,
    position INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    apellido TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS progress (
    player_id TEXT PRIMARY KEY,
    puzzle_index INTEGER NOT NULL DEFAULT 0,
    placed_pieces TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS promo_clicks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    link_id TEXT NOT NULL,
    player_id TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS memory_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    difficulty TEXT NOT NULL DEFAULT 'medium',
    round_status TEXT NOT NULL DEFAULT 'waiting',
    round_starts_at TEXT,
    max_players INTEGER NOT NULL DEFAULT 0,
    deck_seed TEXT NOT NULL DEFAULT 'museo-memoria-1',
    winner_player_id TEXT,
    won_at TEXT,
    game_revision INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS memory_progress (
    player_id TEXT PRIMARY KEY,
    matched_pairs TEXT NOT NULL DEFAULT '[]',
    moves INTEGER NOT NULL DEFAULT 0,
    elapsed_ms INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS memory_cards (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    image_url TEXT NOT NULL,
    image_key TEXT NOT NULL,
    position INTEGER NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS wordsearch_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    theme TEXT NOT NULL DEFAULT 'museo',
    grid_size INTEGER NOT NULL DEFAULT 10,
    custom_words TEXT NOT NULL DEFAULT '[]',
    round_status TEXT NOT NULL DEFAULT 'waiting',
    round_starts_at TEXT,
    max_players INTEGER NOT NULL DEFAULT 0,
    board_seed TEXT NOT NULL DEFAULT 'museo-sopa-1',
    winner_player_id TEXT,
    won_at TEXT,
    game_revision INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS wordsearch_progress (
    player_id TEXT PRIMARY KEY,
    found_words TEXT NOT NULL DEFAULT '[]',
    hints_used INTEGER NOT NULL DEFAULT 0,
    elapsed_ms INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS round_participants (
    game TEXT NOT NULL,
    player_id TEXT NOT NULL,
    joined_at TEXT NOT NULL,
    PRIMARY KEY (game, player_id)
  )`,
  'CREATE INDEX IF NOT EXISTS idx_puzzles_position ON puzzles (position)',
  'CREATE INDEX IF NOT EXISTS idx_promo_clicks_link ON promo_clicks (link_id)',
  'CREATE INDEX IF NOT EXISTS idx_round_participants_game ON round_participants (game)',
];

function ensureLocalDirectory(databaseUrl) {
  if (!databaseUrl.startsWith('file:')) return;
  const filePath = databaseUrl.slice('file:'.length);
  if (!filePath || filePath === ':memory:') return;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function createDatabaseClient() {
  ensureLocalDirectory(env.databaseUrl);
  return createClient({
    url: env.databaseUrl,
    authToken: env.databaseAuthToken,
  });
}

export function getDb() {
  if (!client) client = createDatabaseClient();
  return client;
}

async function runMigrations() {
  const db = getDb();
  if (env.databaseUrl.startsWith('file:')) {
    await db.execute('PRAGMA journal_mode = WAL');
    await db.execute('PRAGMA synchronous = NORMAL');
    await db.execute('PRAGMA busy_timeout = 5000');
  }
  for (const statement of SCHEMA) {
    await db.execute(statement);
  }
  // Migración idempotente para bases SQLite existentes sin columnas de ronda
  const tableInfo = await db.execute('PRAGMA table_info(config)');
  const cols = new Set(tableInfo.rows.map((r) => r.name));
  if (!cols.has('round_status')) {
    await db.execute("ALTER TABLE config ADD COLUMN round_status TEXT NOT NULL DEFAULT 'waiting'");
  }
  if (!cols.has('round_starts_at')) {
    await db.execute('ALTER TABLE config ADD COLUMN round_starts_at TEXT');
  }
  if (!cols.has('max_players')) {
    await db.execute('ALTER TABLE config ADD COLUMN max_players INTEGER NOT NULL DEFAULT 0');
  }
  await db.execute({
    sql: 'INSERT OR IGNORE INTO config (id, updated_at) VALUES (1, ?)',
    args: [new Date().toISOString()],
  });
  await db.execute({
    sql: 'INSERT OR IGNORE INTO memory_config (id, updated_at) VALUES (1, ?)',
    args: [new Date().toISOString()],
  });
  await db.execute({
    sql: 'INSERT OR IGNORE INTO wordsearch_config (id, updated_at) VALUES (1, ?)',
    args: [new Date().toISOString()],
  });
  // Migración idempotente para max_players en memory_config
  const memTableInfo = await db.execute('PRAGMA table_info(memory_config)');
  const memCols = new Set(memTableInfo.rows.map((r) => r.name));
  if (!memCols.has('max_players')) {
    await db.execute('ALTER TABLE memory_config ADD COLUMN max_players INTEGER NOT NULL DEFAULT 0');
  }
  // Migración idempotente para custom_words y max_players en wordsearch_config
  const wsTableInfo = await db.execute('PRAGMA table_info(wordsearch_config)');
  const wsCols = new Set(wsTableInfo.rows.map((r) => r.name));
  if (!wsCols.has('custom_words')) {
    await db.execute("ALTER TABLE wordsearch_config ADD COLUMN custom_words TEXT NOT NULL DEFAULT '[]'");
  }
  if (!wsCols.has('max_players')) {
    await db.execute('ALTER TABLE wordsearch_config ADD COLUMN max_players INTEGER NOT NULL DEFAULT 0');
  }
}

/**
 * Inicializa el esquema una sola vez por proceso. App y seed comparten esta promesa.
 */
export function initDatabase() {
  if (!readyPromise) {
    readyPromise = runMigrations().catch((error) => {
      readyPromise = null;
      throw error;
    });
  }
  return readyPromise;
}

export async function closeDatabase() {
  if (client) {
    client.close();
    client = null;
  }
  readyPromise = null;
}

let writeQueue = Promise.resolve();

/**
 * Serializa operaciones de escritura en SQLite local para evitar errores SQLITE_BUSY
 * cuando 20-60+ jugadores envían jugadas en el mismo milisegundo.
 */
export function withWriteLock(fn) {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.then(
    () => {},
    () => {},
  );
  return run;
}

/**
 * Ejecuta una transacción de escritura serializada con commit/rollback/close automático.
 */
export function withWriteTransaction(fn) {
  return withWriteLock(async () => {
    const tx = await getDb().transaction('write');
    try {
      const result = await fn(tx);
      await tx.commit();
      return result;
    } catch (error) {
      try {
        await tx.rollback();
      } catch {
        // La transacción ya pudo haberse cerrado o revertido.
      }
      throw error;
    } finally {
      try {
        tx.close();
      } catch {
        // Sin efecto.
      }
    }
  });
}
