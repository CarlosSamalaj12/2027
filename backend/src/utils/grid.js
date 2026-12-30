export const PIECE_PRESETS = Object.freeze({
  4: { cols: 2, rows: 2 },
  6: { cols: 3, rows: 2 },
  9: { cols: 3, rows: 3 },
  12: { cols: 4, rows: 3 },
  16: { cols: 4, rows: 4 },
  20: { cols: 5, rows: 4 },
  25: { cols: 5, rows: 5 },
  36: { cols: 6, rows: 6 },
  64: { cols: 8, rows: 8 },
  100: { cols: 10, rows: 10 },
  144: { cols: 12, rows: 12 },
});

export const MIN_GRID_SIDE = 2;
export const MAX_GRID_SIDE = 12;

/**
 * Acepta { pieces } o { cols, rows } con lados entre 2 y 12 (máx. 144 piezas).
 * Devuelve la grilla validada o null si la entrada no sirve.
 */
export function resolveGrid({ pieces, cols, rows } = {}) {
  let parsedCols = cols;
  let parsedRows = rows;

  if (parsedCols === undefined || parsedCols === null || parsedCols === '') {
    if (pieces !== undefined && pieces !== null && pieces !== '') {
      const preset = PIECE_PRESETS[Number(pieces)];
      if (!preset) return null;
      parsedCols = preset.cols;
      parsedRows = preset.rows;
    }
  }

  if (parsedCols === undefined || parsedCols === null || parsedCols === '' || parsedRows === undefined || parsedRows === null || parsedRows === '') {
    return null;
  }

  const c = Number(parsedCols);
  const r = Number(parsedRows);

  if (!Number.isInteger(c) || !Number.isInteger(r)) return null;
  if (c < MIN_GRID_SIDE || c > MAX_GRID_SIDE || r < MIN_GRID_SIDE || r > MAX_GRID_SIDE) return null;

  return { cols: c, rows: r, pieceCount: c * r };
}
