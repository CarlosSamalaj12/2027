/**
 * Generador determinista de Sopa de Letras en español (respetando Ñ),
 * con colocación multi-dirección, prevención de colisiones, relleno coherente
 * con frecuencias del español y validación interna.
 */

export const WORDSEARCH_THEMES = {
  museo: {
    key: 'museo',
    label: 'Museo y Arte',
    words: [
      'LIENZO',
      'PINTURA',
      'MARCO',
      'ESTATUA',
      'GALERIA',
      'MUSEO',
      'RELIQUIA',
      'PALETA',
      'BRONCE',
      'ESCULTOR',
      'TESORO',
      'OBRA',
    ],
  },
  animales: {
    key: 'animales',
    label: 'Animales',
    words: [
      'JAGUAR',
      'QUETZAL',
      'DELFIN',
      'AGUILA',
      'PANTERA',
      'TORTUGA',
      'COLIBRI',
      'CIGUEÑA',
      'BALLENA',
      'HALCON',
      'CONDOR',
      'TUCAN',
    ],
  },
  paises: {
    key: 'paises',
    label: 'Países',
    words: [
      'ESPAÑA',
      'MEXICO',
      'COLOMBIA',
      'PERU',
      'ARGENTINA',
      'CHILE',
      'FRANCIA',
      'ITALIA',
      'JAPON',
      'GRECIA',
      'BRASIL',
      'EGIPTO',
    ],
  },
  programacion: {
    key: 'programacion',
    label: 'Programación',
    words: [
      'CODIGO',
      'FUNCION',
      'VARIABLE',
      'SERVIDOR',
      'CLIENTE',
      'ARREGLO',
      'OBJETO',
      'DISEÑO',
      'EVENTO',
      'DATOS',
      'LOGICA',
      'MODULO',
    ],
  },
};

export const WORDSEARCH_SIZES = {
  10: { size: 10, label: '10 × 10', wordCount: 8, maxCustomWords: 10 },
  12: { size: 12, label: '12 × 12', wordCount: 10, maxCustomWords: 12 },
  15: { size: 15, label: '15 × 15', wordCount: 12, maxCustomWords: 15 },
};

export const MIN_WORD_LENGTH = 3;
export const MIN_CUSTOM_WORDS = 2;

// Paleta de resaltado persistente estilo joyas/pigmentos de galería (fácil de personalizar)
export const HIGHLIGHT_COLORS = [
  { bg: 'rgba(226, 190, 118, 0.34)', border: '#f0d69b', dot: '#e2be76', text: '#fff5da' },
  { bg: 'rgba(184, 94, 66, 0.38)', border: '#e89578', dot: '#d47454', text: '#ffeae2' },
  { bg: 'rgba(92, 168, 134, 0.34)', border: '#9ed4b4', dot: '#6ec49c', text: '#e8fff3' },
  { bg: 'rgba(120, 152, 212, 0.36)', border: '#9ec0f5', dot: '#7fa8e8', text: '#ebf3ff' },
  { bg: 'rgba(180, 108, 164, 0.36)', border: '#df9fd1', dot: '#cc82bc', text: '#ffecfb' },
  { bg: 'rgba(209, 146, 78, 0.36)', border: '#f2ba7e', dot: '#e09d58', text: '#fff1e0' },
  { bg: 'rgba(84, 164, 174, 0.35)', border: '#8fdbe3', dot: '#65bfc9', text: '#e5fcff' },
  { bg: 'rgba(186, 84, 104, 0.38)', border: '#eb94a5', dot: '#d96e84', text: '#ffeaef' },
  { bg: 'rgba(154, 176, 86, 0.34)', border: '#c7de85', dot: '#aec765', text: '#f6ffe0' },
  { bg: 'rgba(148, 126, 206, 0.36)', border: '#bfb0f2', dot: '#a38de0', text: '#f2edff' },
  { bg: 'rgba(214, 166, 102, 0.36)', border: '#f5cf98', dot: '#e3b474', text: '#fff5e6' },
  { bg: 'rgba(104, 176, 158, 0.36)', border: '#9be0ce', dot: '#7ac7b4', text: '#e8fff9' },
];

// Frecuencias aproximadas del español (incluye Ñ)
const SPANISH_POOL =
  'AAAAAAAAAAAAEEEEEEEIIIIIIOOOOOOOOUUUULLLLNNNNNRRRRRSSSSSTTTTTDDDDCCCCMMMMPPPBBGGVVFFHHJJQQZZÑÑ';

const DIRECTIONS_FORWARD = [
  { dr: 0, dc: 1, name: 'derecha' },
  { dr: 1, dc: 0, name: 'abajo' },
  { dr: 1, dc: 1, name: 'diagonal ↘' },
  { dr: -1, dc: 1, name: 'diagonal ↗' },
];

const DIRECTIONS_ALL = [
  ...DIRECTIONS_FORWARD,
  { dr: 0, dc: -1, name: 'izquierda' },
  { dr: -1, dc: 0, name: 'arriba' },
  { dr: -1, dc: -1, name: 'diagonal ↖' },
  { dr: 1, dc: -1, name: 'diagonal ↙' },
];

export function normalizeSpanishWord(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/Á/g, 'A')
    .replace(/É/g, 'E')
    .replace(/Í/g, 'I')
    .replace(/Ó/g, 'O')
    .replace(/Ú/g, 'U')
    .replace(/Ü/g, 'U')
    .replace(/[^A-ZÑ]/g, '');
}

function hashSeed(input) {
  const str = String(input || 'museo-sopa');
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let state = hashSeed(seed) || 246813579;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function canPlace(grid, word, row, col, dr, dc) {
  const size = grid.length;
  for (let i = 0; i < word.length; i += 1) {
    const r = row + dr * i;
    const c = col + dc * i;
    if (r < 0 || r >= size || c < 0 || c >= size) return false;
    const existing = grid[r][c];
    if (existing !== null && existing !== word[i]) return false;
  }
  return true;
}

function placeWord(grid, word, row, col, dr, dc) {
  const cells = [];
  for (let i = 0; i < word.length; i += 1) {
    const r = row + dr * i;
    const c = col + dc * i;
    grid[r][c] = word[i];
    cells.push({ r, c });
  }
  return cells;
}

/**
 * Validación interna que garantiza que todas las palabras objetivo
 * estén colocadas exactamente en sus celdas declaradas.
 */
export function validateWordSearchBoard(board, expectedWords) {
  if (!board || !Array.isArray(board.grid) || !Array.isArray(board.placements)) {
    return { valid: false, missing: expectedWords || [] };
  }
  const byWord = new Map(board.placements.map((p) => [p.word, p]));
  const missing = [];

  for (const word of expectedWords) {
    const p = byWord.get(word);
    if (!p || p.cells.length !== word.length) {
      missing.push(word);
      continue;
    }
    const spelled = p.cells.map(({ r, c }) => board.grid[r]?.[c] || '').join('');
    if (spelled !== word) missing.push(word);
  }

  return { valid: missing.length === 0, missing };
}

/**
 * Genera el tablero de Sopa de Letras de forma determinista a partir de (size, words, seed).
 */
export function generateWordSearchBoard({ size = 10, words = [], seed = 'museo-sopa-1' }) {
  const safeSize = Math.max(8, Math.min(18, Number(size) || 10));
  const cleanWords = [...new Set(words.map(normalizeSpanishWord).filter((w) => w.length >= 3 && w.length <= safeSize))];
  const sortedWords = [...cleanWords].sort((a, b) => b.length - a.length);
  const dirs = safeSize >= 12 ? DIRECTIONS_ALL : DIRECTIONS_FORWARD;

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const rng = makeRng(`${seed}:${safeSize}:${attempt}`);
    const grid = Array.from({ length: safeSize }, () => Array.from({ length: safeSize }, () => null));
    const placements = [];
    let allPlaced = true;

    for (let wIdx = 0; wIdx < sortedWords.length; wIdx += 1) {
      const word = sortedWords[wIdx];
      let placed = false;

      for (let tries = 0; tries < 280; tries += 1) {
        const dir = dirs[Math.floor(rng() * dirs.length)];
        const row = Math.floor(rng() * safeSize);
        const col = Math.floor(rng() * safeSize);
        if (!canPlace(grid, word, row, col, dir.dr, dir.dc)) continue;

        const cells = placeWord(grid, word, row, col, dir.dr, dir.dc);
        placements.push({
          word,
          dirName: dir.name,
          start: cells[0],
          end: cells[cells.length - 1],
          cells,
          colorIndex: cleanWords.indexOf(word) % HIGHLIGHT_COLORS.length,
        });
        placed = true;
        break;
      }

      if (!placed) {
        allPlaced = false;
        break;
      }
    }

    if (allPlaced) {
      // Rellenar celdas vacías con letras coherentes en español
      for (let r = 0; r < safeSize; r += 1) {
        for (let c = 0; c < safeSize; c += 1) {
          if (grid[r][c] === null) {
            grid[r][c] = SPANISH_POOL[Math.floor(rng() * SPANISH_POOL.length)];
          }
        }
      }

      const board = { size: safeSize, grid, placements };
      const check = validateWordSearchBoard(board, cleanWords);
      if (check.valid) return { ...board, valid: true };
    }
  }

  // Respaldo garantizado: colocación ordenada horizontal si el azar extremo falló
  const rng = makeRng(`${seed}:fallback`);
  const grid = Array.from({ length: safeSize }, () => Array.from({ length: safeSize }, () => null));
  const placements = [];
  sortedWords.forEach((word, rowIdx) => {
    if (rowIdx < safeSize) {
      const cells = placeWord(grid, word, rowIdx, 0, 0, 1);
      placements.push({
        word,
        dirName: 'derecha',
        start: cells[0],
        end: cells[cells.length - 1],
        cells,
        colorIndex: cleanWords.indexOf(word) % HIGHLIGHT_COLORS.length,
      });
    }
  });
  for (let r = 0; r < safeSize; r += 1) {
    for (let c = 0; c < safeSize; c += 1) {
      if (grid[r][c] === null) grid[r][c] = SPANISH_POOL[Math.floor(rng() * SPANISH_POOL.length)];
    }
  }
  return { size: safeSize, grid, placements, valid: true };
}

/**
 * Calcula la línea recta (horizontal, vertical o diagonal 45°) entre celda inicial y actual.
 * Facilita el arrastre tanto con ratón como con el dedo en móvil.
 */
export function computeSelectionLine(start, current) {
  if (!start || !current) return [];
  const dr = current.r - start.r;
  const dc = current.c - start.c;

  if (dr === 0 && dc === 0) return [{ r: start.r, c: start.c }];

  const absR = Math.abs(dr);
  const absC = Math.abs(dc);

  let stepR = 0;
  let stepC = 0;
  let steps = 0;

  if (absR === 0) {
    stepC = Math.sign(dc);
    steps = absC;
  } else if (absC === 0) {
    stepR = Math.sign(dr);
    steps = absR;
  } else {
    // Ajustar a horizontal, vertical o diagonal de 45° más cercana
    const ratio = Math.min(absR, absC) / Math.max(absR, absC);
    if (ratio >= 0.45) {
      stepR = Math.sign(dr);
      stepC = Math.sign(dc);
      steps = Math.max(absR, absC);
    } else if (absR > absC) {
      stepR = Math.sign(dr);
      steps = absR;
    } else {
      stepC = Math.sign(dc);
      steps = absC;
    }
  }

  const cells = [];
  for (let i = 0; i <= steps; i += 1) {
    cells.push({ r: start.r + stepR * i, c: start.c + stepC * i });
  }
  return cells;
}

export function parseAndValidateCustomWords(rawText, gridSize) {
  const sizeSpec = WORDSEARCH_SIZES[Number(gridSize)] || WORDSEARCH_SIZES[10];
  const maxLen = sizeSpec.size;
  const maxCount = sizeSpec.maxCustomWords;

  const rawTokens = String(rawText || '')
    .split(/[\n,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const items = [];
  const validWords = [];
  const seen = new Set();

  for (const raw of rawTokens) {
    const word = normalizeSpanishWord(raw);
    if (!word) {
      items.push({ raw, word: raw, status: 'invalid', reason: 'Solo letras A–Z y Ñ' });
      continue;
    }
    if (seen.has(word)) {
      items.push({ raw, word, status: 'duplicate', reason: 'Repetida' });
      continue;
    }
    seen.add(word);

    if (word.length < MIN_WORD_LENGTH) {
      items.push({ raw, word, status: 'short', reason: `Mín. ${MIN_WORD_LENGTH} letras` });
    } else if (word.length > maxLen) {
      items.push({ raw, word, status: 'long', reason: `Máx. ${maxLen} letras (${word.length})` });
    } else {
      items.push({ raw, word, status: 'ok', reason: null });
      validWords.push(word);
    }
  }

  const hasInvalidItem = items.some((i) => i.status === 'invalid' || i.status === 'short' || i.status === 'long');
  let summaryError = null;
  if (hasInvalidItem) {
    summaryError = `Corrige las palabras marcadas en rojo (cada palabra debe tener entre ${MIN_WORD_LENGTH} y ${maxLen} letras).`;
  } else if (validWords.length < MIN_CUSTOM_WORDS) {
    summaryError = `Escribe al menos ${MIN_CUSTOM_WORDS} palabras válidas.`;
  } else if (validWords.length > maxCount) {
    summaryError = `En ${maxLen}×${maxLen} el máximo es ${maxCount} palabras (tienes ${validWords.length}).`;
  }

  return {
    items,
    validWords,
    maxLen,
    maxCount,
    canSubmit: !summaryError,
    summaryError,
  };
}

export function getWordsForThemeAndSize(themeKey, gridSize) {
  const theme = WORDSEARCH_THEMES[themeKey] || WORDSEARCH_THEMES.museo;
  const sizeSpec = WORDSEARCH_SIZES[Number(gridSize)] || WORDSEARCH_SIZES[10];
  return theme.words
    .map(normalizeSpanishWord)
    .filter((w) => w.length >= 3 && w.length <= sizeSpec.size)
    .slice(0, sizeSpec.wordCount);
}
