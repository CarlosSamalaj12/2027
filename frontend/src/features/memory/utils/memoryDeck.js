/**
 * Catálogo de 12 reliquias de museo para el Memotest, barajado determinista
 * y persistencia de mejores marcas por dificultad en localStorage.
 */

export const MEMORY_DIFFICULTIES = {
  easy: { key: 'easy', label: 'Fácil', cols: 4, rows: 3, totalPairs: 6 },
  medium: { key: 'medium', label: 'Medio', cols: 4, rows: 4, totalPairs: 8 },
  hard: { key: 'hard', label: 'Difícil', cols: 6, rows: 4, totalPairs: 12 },
};

export const MUSEUM_RELICS = [
  { id: 0, name: 'Corona Real', accent: '#b8862d' },
  { id: 1, name: 'Ánfora', accent: '#9e4736' },
  { id: 2, name: 'Lienzo', accent: '#7c4e24' },
  { id: 3, name: 'Llave de Oro', accent: '#a87b28' },
  { id: 4, name: 'Reloj Antiguo', accent: '#6d4b34' },
  { id: 5, name: 'Gema Imperial', accent: '#8e2d3b' },
  { id: 6, name: 'Templo Clásico', accent: '#5a4636' },
  { id: 7, name: 'Lámpara', accent: '#b27a24' },
  { id: 8, name: 'Pergamino', accent: '#7a5735' },
  { id: 9, name: 'Violín', accent: '#7d3726' },
  { id: 10, name: 'Máscara', accent: '#5e3c4c' },
  { id: 11, name: 'Brújula', accent: '#445a54' },
];

function hashSeed(input) {
  const str = String(input || 'museo-memoria');
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let state = hashSeed(seed) || 987654321;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

/**
 * Construye y baraja el mazo de cartas para la dificultad, semilla y fotos personalizadas.
 * Si hay menos fotos subidas que parejas en la dificultad actual, las faltantes usan reliquias SVG.
 */
export function buildMemoryDeck(totalPairs, seed = 'museo-memoria-1', customCards = []) {
  const count = Math.min(MUSEUM_RELICS.length, Math.max(2, Number(totalPairs) || 8));
  const cards = [];
  for (let pairId = 0; pairId < count; pairId += 1) {
    const fallback = MUSEUM_RELICS[pairId];
    const custom = Array.isArray(customCards) ? customCards[pairId] : null;
    const relic = custom?.imageUrl
      ? {
          id: pairId,
          name: custom.title || fallback.name,
          accent: fallback.accent,
          imageUrl: custom.imageUrl,
        }
      : fallback;
    cards.push({ cardKey: `${pairId}-a`, pairId, relic });
    cards.push({ cardKey: `${pairId}-b`, pairId, relic });
  }

  const rng = makeRng(`${seed}:${count}`);
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function formatTimer(ms) {
  const totalSeconds = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

const BEST_STORAGE_KEY = 'museo_memory_best_v1';

export function getBestRecord(difficulty) {
  try {
    const raw = window.localStorage.getItem(BEST_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed?.[difficulty] || null;
  } catch {
    return null;
  }
}

export function saveBestRecord(difficulty, { moves, elapsedMs }) {
  try {
    const raw = window.localStorage.getItem(BEST_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const prev = parsed?.[difficulty] || null;
    const isBetter =
      !prev ||
      elapsedMs < prev.elapsedMs ||
      (elapsedMs === prev.elapsedMs && moves < prev.moves);

    if (isBetter) {
      const next = { moves, elapsedMs, savedAt: new Date().toISOString() };
      parsed[difficulty] = next;
      window.localStorage.setItem(BEST_STORAGE_KEY, JSON.stringify(parsed));
      return { record: next, isNewBest: true };
    }
    return { record: prev, isNewBest: false };
  } catch {
    return { record: null, isNewBest: false };
  }
}
