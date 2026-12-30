/**
 * Algoritmo de división en piezas tipo rompecabezas clásico (jigsaw con pestañas y muescas)
 * y detección de encaje magnético.
 *
 * No se suben ni se generan imágenes extra: cada pieza recorta la misma imagen WebP
 * mediante un <clipPath> SVG con curvas Bézier suaves. Así las piezas encajan visualmente
 * entre sí en cualquier relación de aspecto y tamaño de pantalla.
 */

function hashString(input) {
  const str = String(input || 'museo');
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function makeRng(seed) {
  let state = hashString(seed) || 123456789;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

/**
 * Construye la matriz determinista de bordes (pestaña +1, muesca -1, recto 0).
 * Cada borde compartido entre dos piezas adyacentes tiene signos opuestos para encajar.
 */
export function buildJigsawEdges(cols, rows, seed = 'museo') {
  const safeCols = Math.max(1, Number(cols) || 1);
  const safeRows = Math.max(1, Number(rows) || 1);
  const rng = makeRng(`${seed}:${safeCols}x${safeRows}`);

  // Aristas horizontales (entre fila r-1 y r)
  const horizontal = Array.from({ length: safeRows + 1 }, () =>
    Array.from({ length: safeCols }, () => 0),
  );
  for (let r = 1; r < safeRows; r += 1) {
    for (let c = 0; c < safeCols; c += 1) {
      horizontal[r][c] = rng() > 0.5 ? 1 : -1;
    }
  }

  // Aristas verticales (entre col c-1 y c)
  const vertical = Array.from({ length: safeRows }, () =>
    Array.from({ length: safeCols + 1 }, () => 0),
  );
  for (let r = 0; r < safeRows; r += 1) {
    for (let c = 1; c < safeCols; c += 1) {
      vertical[r][c] = rng() > 0.5 ? 1 : -1;
    }
  }

  const edges = [];
  for (let r = 0; r < safeRows; r += 1) {
    for (let c = 0; c < safeCols; c += 1) {
      edges.push({
        top: -horizontal[r][c],
        right: vertical[r][c + 1],
        bottom: horizontal[r + 1][c],
        left: -vertical[r][c],
      });
    }
  }
  return edges;
}

/**
 * Dibuja un borde entre (x0, y0) y (x1, y1) con pestaña/muesca clásica de rompecabezas.
 * dir: 0 = recto, +1 = hacia afuera a la izquierda del vector (x0->x1), -1 = hacia adentro.
 */
function edgeSegment(x0, y0, x1, y1, dir, tabSize) {
  if (!dir) return `L ${x1.toFixed(2)} ${y1.toFixed(2)}`;

  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  // Vector unitario tangente (tx, ty) y normal hacia afuera (nx, ny)
  const tx = dx / len;
  const ty = dy / len;
  const nx = ty;
  const ny = -tx;

  const t = dir * tabSize;
  const p = (u, v) =>
    `${(x0 + tx * len * u + nx * t * v).toFixed(2)} ${(y0 + ty * len * u + ny * t * v).toFixed(2)}`;

  // Curva Bézier clásica con cuello estrecho y cabeza redondeada
  return [
    `L ${p(0.34, 0)}`,
    `C ${p(0.42, 0)} ${p(0.40, 0.22)} ${p(0.35, 0.48)}`,
    `C ${p(0.30, 0.78)} ${p(0.37, 1.0)} ${p(0.50, 1.0)}`,
    `C ${p(0.63, 1.0)} ${p(0.70, 0.78)} ${p(0.65, 0.48)}`,
    `C ${p(0.60, 0.22)} ${p(0.58, 0)} ${p(0.66, 0)}`,
    `L ${x1.toFixed(2)} ${y1.toFixed(2)}`,
  ].join(' ');
}

/**
 * Devuelve el path SVG exacto de una pieza en coordenadas del tablero (0..cols*cellW, 0..rows*cellH).
 */
export function buildPiecePath(col, row, cellW, cellH, edges) {
  const x0 = col * cellW;
  const y0 = row * cellH;
  const x1 = x0 + cellW;
  const y1 = y0 + cellH;
  const tabSize = Math.min(cellW, cellH) * 0.21;

  return [
    `M ${x0.toFixed(2)} ${y0.toFixed(2)}`,
    edgeSegment(x0, y0, x1, y0, edges.top, tabSize),
    edgeSegment(x1, y0, x1, y1, edges.right, tabSize),
    edgeSegment(x1, y1, x0, y1, edges.bottom, tabSize),
    edgeSegment(x0, y1, x0, y0, edges.left, tabSize),
    'Z',
  ].join(' ');
}

/**
 * Devuelve un único path SVG con todas las divisiones internas del rompecabezas dibujadas
 * una sola vez (sin líneas duplicadas), ideal para renderizar contornos punteados nítidos.
 */
export function buildJigsawGridPath(cols, rows, cellW, cellH, pieces) {
  const safeCols = Math.max(1, Number(cols) || 1);
  const safeRows = Math.max(1, Number(rows) || 1);
  const tabSize = Math.min(cellW, cellH) * 0.21;
  const segments = [];

  // Divisiones horizontales internas (fila r-1 con fila r)
  for (let r = 1; r < safeRows; r += 1) {
    const y = r * cellH;
    for (let c = 0; c < safeCols; c += 1) {
      const piece = pieces[r * safeCols + c];
      const x0 = c * cellW;
      const x1 = x0 + cellW;
      segments.push(`M ${x0.toFixed(2)} ${y.toFixed(2)} ${edgeSegment(x0, y, x1, y, piece.edges.top, tabSize)}`);
    }
  }

  // Divisiones verticales internas (columna c-1 con columna c)
  for (let r = 0; r < safeRows; r += 1) {
    const y0 = r * cellH;
    const y1 = y0 + cellH;
    for (let c = 1; c < safeCols; c += 1) {
      const leftPiece = pieces[r * safeCols + (c - 1)];
      const x = c * cellW;
      segments.push(`M ${x.toFixed(2)} ${y0.toFixed(2)} ${edgeSegment(x, y0, x, y1, leftPiece.edges.right, tabSize)}`);
    }
  }

  return segments.join(' ');
}

/**
 * Devuelve el rectángulo envolvente (con margen para pestañas) para recortar el viewBox de la pieza.
 */
export function getPieceViewBox(col, row, cellW, cellH) {
  const pad = Math.min(cellW, cellH) * 0.26;
  return {
    x: col * cellW - pad,
    y: row * cellH - pad,
    width: cellW + pad * 2,
    height: cellH + pad * 2,
    pad,
  };
}

/**
 * Convierte un número (1, 2, 3...) a romano para la placa de museo.
 */
export function toRomanNumeral(num) {
  const value = Math.max(1, Math.floor(Number(num) || 1));
  const map = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = value;
  let out = '';
  for (const [n, sym] of map) {
    while (rem >= n) {
      out += sym;
      rem -= n;
    }
  }
  return out;
}

/**
 * @param {number} cols
 * @param {number} rows
 * @param {string} [seed]
 */
export function buildPieces(cols, rows, seed = 'museo') {
  const safeCols = Math.max(1, Number(cols) || 1);
  const safeRows = Math.max(1, Number(rows) || 1);
  const edgeList = buildJigsawEdges(safeCols, safeRows, seed);
  const pieces = [];

  for (let row = 0; row < safeRows; row += 1) {
    for (let col = 0; col < safeCols; col += 1) {
      const index = row * safeCols + col;
      const backgroundPositionX = safeCols > 1 ? `${(col / (safeCols - 1)) * 100}%` : '0%';
      const backgroundPositionY = safeRows > 1 ? `${(row / (safeRows - 1)) * 100}%` : '0%';

      pieces.push({
        index,
        row,
        col,
        edges: edgeList[index],
        leftPct: (col / safeCols) * 100,
        topPct: (row / safeRows) * 100,
        widthPct: 100 / safeCols,
        heightPct: 100 / safeRows,
        backgroundSize: `${safeCols * 100}% ${safeRows * 100}%`,
        backgroundPosition: `${backgroundPositionX} ${backgroundPositionY}`,
      });
    }
  }

  return pieces;
}

/**
 * Mezcla las piezas de forma determinista por obra para que la bandeja no salga ordenada.
 */
export function shufflePieces(pieces, seed = 'museo') {
  const rng = makeRng(`shuffle:${seed}:${pieces.length}`);
  const copy = [...pieces];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Devuelve el estilo CSS para pintar una pieza en cualquier tamaño (bandeja o tablero).
 * @param {{ backgroundSize: string, backgroundPosition: string }} piece
 * @param {string} imageUrl
 */
export function pieceBackgroundStyle(piece, imageUrl) {
  return {
    backgroundImage: `url("${imageUrl}")`,
    backgroundSize: piece.backgroundSize,
    backgroundPosition: piece.backgroundPosition,
  };
}

/**
 * Detecta si el centro de la pieza flotante está dentro de la zona magnética de su casilla.
 * La tolerancia es proporcional al tamaño de celda, con un mínimo táctil de 20px.
 *
 * @param {object} params
 * @param {number} params.centerX centro X de la pieza en coordenadas de pantalla (px)
 * @param {number} params.centerY centro Y de la pieza en coordenadas de pantalla (px)
 * @param {{ left: number, top: number, width: number, height: number }} params.boardRect
 * @param {number} params.cols
 * @param {number} params.rows
 * @param {number} params.col columna destino de la pieza (0..cols-1)
 * @param {number} params.row fila destino de la pieza (0..rows-1)
 * @param {number} [params.toleranceFactor=0.72]
 * @returns {boolean}
 */
export function isWithinSnapTolerance({
  centerX,
  centerY,
  boardRect,
  cols,
  rows,
  col,
  row,
  toleranceFactor = 0.72,
}) {
  if (!boardRect || !cols || !rows) return false;

  const cellW = boardRect.width / cols;
  const cellH = boardRect.height / rows;
  const targetX = boardRect.left + (col + 0.5) * cellW;
  const targetY = boardRect.top + (row + 0.5) * cellH;

  const tolX = Math.max(20, cellW * toleranceFactor);
  const tolY = Math.max(20, cellH * toleranceFactor);

  return Math.abs(centerX - targetX) <= tolX && Math.abs(centerY - targetY) <= tolY;
}

/**
 * Elige la pieza no colocada más cercana al punto soltado si está dentro de tolerancia.
 * El tablero solo permite colocar cada pieza en su casilla correcta; esta función añade
 * el encastre magnético cuando el dedo queda cerca de la casilla aun sin soltar exactamente.
 *
 * @param {object} params
 * @param {{x: number, y: number, pieceIndex: number, centerX: number, centerY: number}} params.candidate
 * @param {Array<object>} params.pieces
 * @param {Set<number>} params.placed
 * @param {{ left: number, top: number, width: number, height: number }} params.boardRect
 * @param {number} params.cols
 * @param {number} params.rows
 * @returns {number|null} índice de la pieza que debe encajar, o null.
 */
export function findSnapCandidate({ candidate, pieces, placed, boardRect, cols, rows }) {
  const piece = pieces[candidate.pieceIndex];
  if (!piece || placed.has(piece.index)) return null;

  const snaps = isWithinSnapTolerance({
    centerX: candidate.centerX,
    centerY: candidate.centerY,
    boardRect,
    cols,
    rows,
    col: piece.col,
    row: piece.row,
  });

  return snaps ? piece.index : null;
}

/**
 * Progreso total del recorrido para la barra principal.
 * @param {number} puzzleIndex rompecabezas completados
 * @param {number} placedInCurrent piezas colocadas en el actual
 * @param {number} currentPieces total de piezas del actual
 * @param {number} targetPuzzles meta
 */
export function overallPercent(puzzleIndex, placedInCurrent, currentPieces, targetPuzzles) {
  if (!targetPuzzles || targetPuzzles < 1) return 0;
  if (puzzleIndex >= targetPuzzles) return 100;
  const fraction = currentPieces > 0 ? Math.min(1, placedInCurrent / currentPieces) : 0;
  const value = ((puzzleIndex + fraction) / targetPuzzles) * 100;
  return Math.min(100, Math.max(0, Math.round(value)));
}
