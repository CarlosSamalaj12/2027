import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Hand, Layers, X, ZoomIn, ZoomOut } from 'lucide-react';
import { assetUrl } from '../../../services/api.js';
import { useElementSize } from '../../../hooks/useElementSize.js';
import { FloatingCallout, SparkleBurst } from '../../../components/GameEffects.jsx';
import {
  playArtworkCompleteSound,
  playMismatchSound,
  playSelectSound,
  playSnapSound,
} from '../../memory/utils/memoryAudio.js';
import {
  buildJigsawGridPath,
  buildPiecePath,
  buildPieces,
  getPieceViewBox,
  isWithinSnapTolerance,
  shufflePieces,
  toRomanNumeral,
} from '../../../utils/puzzle.js';

const MAX_BOARD_WIDTH = 560;
const UNIT_CELL = 100; // base de coordenadas SVG normalizada

function computeBoardLayout(containerSize, aspect) {
  const safeW = containerSize.width || 390;
  const safeH = containerSize.height || 680;
  const isMobile = safeW < 640;
  const padX = isMobile ? 8 : 16;
  const padY = isMobile ? 4 : 12;
  const frameChrome = isMobile ? 24 : 52; // marco compacto en móvil vs amplio en escritorio
  const verticalChrome = isMobile ? 44 : 100; // lámpara + placa de museo

  // En móvil reservamos al menos ~40% de la altura para la bandeja (2-3 filas visibles de piezas)
  // y en escritorio ~195px para la bandeja inferior.
  const trayReserve = isMobile
    ? Math.max(210, Math.round(safeH * 0.4))
    : Math.min(220, Math.max(150, Math.round(safeH * 0.25)));
  const maxStageHeight = Math.max(170, safeH - trayReserve);

  const availableWidth = Math.max(
    140,
    Math.min(safeW - padX * 2 - frameChrome, MAX_BOARD_WIDTH),
  );
  const availableHeight = Math.max(
    120,
    maxStageHeight - padY * 2 - verticalChrome - frameChrome,
  );
  const safeAspect = aspect > 0 ? aspect : 1;

  if (availableWidth / availableHeight > safeAspect) {
    return {
      width: Math.floor(availableHeight * safeAspect),
      height: Math.floor(availableHeight),
      frameChrome,
      isMobile,
    };
  }
  return {
    width: Math.floor(availableWidth),
    height: Math.floor(availableWidth / safeAspect),
    frameChrome,
    isMobile,
  };
}

/**
 * Filigrana ornamental barroca para las 4 esquinas del marco de pintura.
 */
function FrameCorner({ positionClass, flip = '' }) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={`frame-corner-ornament ${positionClass}`}
      style={flip ? { transform: flip } : undefined}
      aria-hidden="true"
    >
      <path
        d="M2 28V8C2 4.7 4.7 2 8 2H28"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M3 18C9 18 18 9 18 3M7 22C10 15 15 10 22 7M5 5L12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="6.2" cy="6.2" r="2.2" fill="currentColor" />
      <circle cx="13.5" cy="6.2" r="1.1" fill="currentColor" />
      <circle cx="6.2" cy="13.5" r="1.1" fill="currentColor" />
    </svg>
  );
}

/**
 * Mini-ícono arquitectónico de fachada de museo clásico para la señalética de sala.
 */
function MuseumTempleIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 48 34" className={className} aria-hidden="true">
      <path
        d="M4 12L24 3L44 12H4Z"
        fill="rgba(242, 213, 146, 0.16)"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <line x1="6" y1="15" x2="42" y2="15" stroke="currentColor" strokeWidth="1.2" />
      <line x1="11" y1="15" x2="11" y2="27" stroke="currentColor" strokeWidth="2" />
      <line x1="19.5" y1="15" x2="19.5" y2="27" stroke="currentColor" strokeWidth="2" />
      <line x1="28.5" y1="15" x2="28.5" y2="27" stroke="currentColor" strokeWidth="2" />
      <line x1="37" y1="15" x2="37" y2="27" stroke="currentColor" strokeWidth="2" />
      <line x1="5" y1="28" x2="43" y2="28" stroke="currentColor" strokeWidth="1.5" />
      <line x1="3" y1="31.5" x2="45" y2="31.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

/**
 * Mini-detalle de cordón de terciopelo burdeos con postes de latón (barrera de galería).
 */
function VelvetStanchion({ className = '' }) {
  return (
    <svg viewBox="0 0 180 56" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="brassPost" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#8c6326" />
          <stop offset="50%" stopColor="#f8e3ae" />
          <stop offset="100%" stopColor="#6c4917" />
        </linearGradient>
        <linearGradient id="velvetRope" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3c6fd1" />
          <stop offset="55%" stopColor="#1e3c78" />
          <stop offset="100%" stopColor="#0c1b3b" />
        </linearGradient>
      </defs>
      <path
        d="M22 16 Q90 48 158 16"
        fill="none"
        stroke="rgba(0,0,0,0.55)"
        strokeWidth="7"
        strokeLinecap="round"
        transform="translate(0, 2)"
      />
      <path
        d="M22 16 Q90 48 158 16"
        fill="none"
        stroke="url(#velvetRope)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <rect x="18" y="14" width="6" height="38" rx="1" fill="url(#brassPost)" />
      <circle cx="21" cy="12" r="5" fill="url(#brassPost)" />
      <ellipse cx="21" cy="52" rx="12" ry="3.2" fill="url(#brassPost)" />
      <rect x="156" y="14" width="6" height="38" rx="1" fill="url(#brassPost)" />
      <circle cx="159" cy="12" r="5" fill="url(#brassPost)" />
      <ellipse cx="159" cy="52" rx="12" ry="3.2" fill="url(#brassPost)" />
    </svg>
  );
}

const preventContextMenu = (event) => event.preventDefault();

/**
 * Renderiza una pieza individual en forma real de rompecabezas (SVG clipPath + imagen WebP).
 */
const JigsawPieceSvg = memo(function JigsawPieceSvg({
  imageUrl,
  path,
  viewBox,
  boardSvgW,
  boardSvgH,
  clipId,
  className = '',
  strokeColor = 'rgba(248, 233, 200, 0.58)',
  strokeWidth = 2.4,
}) {
  return (
    <svg
      viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={path} />
        </clipPath>
      </defs>
      <image
        href={imageUrl}
        x="0"
        y="0"
        width={boardSvgW}
        height={boardSvgH}
        preserveAspectRatio="none"
        clipPath={`url(#${clipId})`}
      />
      <path
        d={path}
        fill="none"
        stroke="rgba(0, 0, 0, 0.45)"
        strokeWidth={strokeWidth * 1.45}
        strokeLinejoin="round"
      />
      <path
        d={path}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </svg>
  );
});

/**
 * Botón memoizado de pieza en la bandeja para evitar re-renderizar hasta 144 SVG
 * en cada fotograma de arrastre (60 FPS en móvil).
 */
const TrayPieceButton = memo(function TrayPieceButton({
  pieceIndex,
  enterDelayMs,
  totalPieces,
  geom,
  imageUrl,
  boardSvgW,
  boardSvgH,
  clipId,
  isDragging,
  isSelected,
  locked,
  isMobile,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}) {
  const pieceAspect = geom.viewBox.width / geom.viewBox.height;
  return (
    <button
      type="button"
      data-piece-index={pieceIndex}
      aria-label={`Pieza ${pieceIndex + 1} de ${totalPieces}. Tócala para seleccionar o arrástrala al cuadro.`}
      aria-pressed={isSelected}
      disabled={locked}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={preventContextMenu}
      className={`piece-tray-item piece-tray-enter relative shrink-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 ${
        isDragging ? 'opacity-20' : 'opacity-100'
      } ${isSelected ? 'piece-tray-selected' : ''} ${locked ? 'cursor-not-allowed opacity-40' : ''}`}
      style={{
        width: isMobile ? 'min(100%, 82px)' : '72px',
        aspectRatio: `${pieceAspect}`,
        touchAction: isMobile ? (isSelected ? 'none' : 'pan-y') : 'none',
        '--enter-delay': `${enterDelayMs}ms`,
      }}
    >
      <JigsawPieceSvg
        imageUrl={imageUrl}
        path={geom.path}
        viewBox={geom.viewBox}
        boardSvgW={boardSvgW}
        boardSvgH={boardSvgH}
        clipId={clipId}
        className="h-full w-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.8)]"
        strokeColor={isSelected ? '#fff2c2' : 'rgba(248, 233, 200, 0.62)'}
        strokeWidth={isSelected ? 4.4 : 2.6}
      />
    </button>
  );
});

/**
 * Tablero táctil de museo optimizado para móvil y escritorio:
 * - Cuadro gigante ocupando ~90% del ancho en móvil con contornos punteados nítidos (sin imagen guía).
 * - Doble interacción intuitiva:
 *   1) Tocar una pieza en la bandeja y luego tocar su silueta en el cuadro (ideal en móvil).
 *   2) Arrastrar directamente desde la bandeja hacia el cuadro (deslizando horizontalmente se recorren piezas).
 * - Botón de lupa (1× / 1.65×) para rompecabezas grandes (5×5 hasta 12×12).
 */
export function PuzzleBoard({
  puzzle,
  puzzleIndex,
  placedPieces = [],
  onSnap,
  locked = false,
  muted = false,
  hotelName = 'Hotel Jardines del Lago',
}) {
  const cols = puzzle.cols;
  const rows = puzzle.rows;
  const imageUrl = assetUrl(puzzle.imageUrl);
  const uid = useId().replace(/:/g, '');

  const pieces = useMemo(
    () => buildPieces(cols, rows, puzzle.id || puzzle.title),
    [cols, rows, puzzle.id, puzzle.title],
  );

  const aspect = puzzle.width / puzzle.height;
  const svgCellW = UNIT_CELL;
  const svgCellH = useMemo(() => {
    const cellAspect = (puzzle.width / cols) / (puzzle.height / rows);
    return Math.max(40, Math.round(UNIT_CELL / (cellAspect || 1)));
  }, [puzzle.width, puzzle.height, cols, rows]);
  const boardSvgW = svgCellW * cols;
  const boardSvgH = svgCellH * rows;

  const pieceGeometry = useMemo(() => {
    return pieces.map((piece) => ({
      path: buildPiecePath(piece.col, piece.row, svgCellW, svgCellH, piece.edges),
      viewBox: getPieceViewBox(piece.col, piece.row, svgCellW, svgCellH),
    }));
  }, [pieces, svgCellW, svgCellH]);

  const dottedGridPath = useMemo(
    () => buildJigsawGridPath(cols, rows, svgCellW, svgCellH, pieces),
    [cols, rows, svgCellW, svgCellH, pieces],
  );

  const containerRef = useRef(null);
  const trayRef = useRef(null);
  const boardRef = useRef(null);
  const dragRef = useRef(null);
  const pendingGestureRef = useRef(null);
  const rafRef = useRef(0);
  const latestPointRef = useRef(null);
  const mountedRef = useRef(true);
  const missTimerRef = useRef(0);

  const containerSize = useElementSize(containerRef);
  const layout = useMemo(() => computeBoardLayout(containerSize, aspect), [containerSize, aspect]);

  const [optimistic, setOptimistic] = useState([]);
  const [drag, setDrag] = useState(null);
  const [selectedPieceIndex, setSelectedPieceIndex] = useState(null);
  const [zoomed, setZoomed] = useState(false);
  const [missFeedback, setMissFeedback] = useState(false);
  const [snapEffects, setSnapEffects] = useState([]);
  const [artworkFlash, setArtworkFlash] = useState(false);
  const [frameHitKey, setFrameHitKey] = useState(0);
  const [flyingPieces, setFlyingPieces] = useState([]);
  const [inFlightIndices, setInFlightIndices] = useState([]);

  const streakRef = useRef(0);
  const effectSeqRef = useRef(0);
  const flashTimerRef = useRef(0);
  const zoomFactor = zoomed ? 1.65 : 1;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.clearTimeout(missTimerRef.current);
      window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  // Al cambiar de rompecabezas se limpia estado local.
  useEffect(() => {
    setOptimistic([]);
    setDrag(null);
    setSelectedPieceIndex(null);
    setZoomed(false);
    setMissFeedback(false);
    setSnapEffects([]);
    setArtworkFlash(false);
    setFrameHitKey(0);
    setFlyingPieces([]);
    setInFlightIndices([]);
    streakRef.current = 0;
    dragRef.current = null;
    pendingGestureRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
  }, [puzzleIndex, puzzle.id]);

  // Cuando el servidor confirma piezas, se retiran de la capa optimista y se limpia selección si ya se colocó.
  useEffect(() => {
    const serverSet = new Set(placedPieces);
    setOptimistic((previous) => {
      if (previous.length === 0) return previous;
      const next = previous.filter((index) => !serverSet.has(index));
      return next.length === previous.length ? previous : next;
    });
    setSelectedPieceIndex((prev) => (prev !== null && serverSet.has(prev) ? null : prev));
  }, [placedPieces]);

  const placedSet = useMemo(() => {
    const set = new Set(placedPieces);
    for (const index of optimistic) set.add(index);
    return set;
  }, [placedPieces, optimistic]);

  const shuffledOrder = useMemo(
    () => shufflePieces(pieces, puzzle.id || puzzle.title),
    [pieces, puzzle.id, puzzle.title],
  );

  const remainingPieces = useMemo(
    () => shuffledOrder.filter((piece) => !placedSet.has(piece.index)),
    [shuffledOrder, placedSet],
  );

  const triggerMissFeedback = useCallback(() => {
    streakRef.current = 0;
    playMismatchSound(muted);
    setMissFeedback(true);
    try {
      navigator.vibrate?.([12, 30, 12]);
    } catch {
      // Vibración opcional.
    }
    window.clearTimeout(missTimerRef.current);
    missTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setMissFeedback(false);
    }, 320);
  }, [muted]);

  const triggerLandingEffects = useCallback(
    (pieceIndex, nextStreak, completesArtwork) => {
      if (!mountedRef.current) return;
      const piece = pieces[pieceIndex];
      setFrameHitKey((k) => k + 1);

      if (completesArtwork) {
        playArtworkCompleteSound(muted);
        setArtworkFlash(true);
        window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) setArtworkFlash(false);
        }, 850);
      } else {
        playSnapSound(muted, nextStreak);
      }

      if (piece) {
        effectSeqRef.current += 1;
        const effectId = effectSeqRef.current;
        const xPct = Math.min(92, Math.max(8, ((piece.col + 0.5) / cols) * 100));
        const yPct = Math.min(92, Math.max(8, ((piece.row + 0.5) / rows) * 100));
        const callout = completesArtwork
          ? '¡Obra completa!'
          : nextStreak >= 3
            ? `¡Racha ×${nextStreak}!`
            : '+1';
        const highlight = completesArtwork || nextStreak >= 3;
        setSnapEffects((prev) => [...prev.slice(-3), { id: effectId, xPct, yPct, callout, highlight }]);
        window.setTimeout(() => {
          if (mountedRef.current) {
            setSnapEffects((prev) => prev.filter((item) => item.id !== effectId));
          }
        }, 950);
      }

      try {
        navigator.vibrate?.(completesArtwork ? [18, 35, 28] : 14);
      } catch {
        // Vibración opcional.
      }
    },
    [cols, muted, pieces, rows],
  );

  const commitSnap = useCallback(
    (pieceIndex, { flyFromRect = null } = {}) => {
      setSelectedPieceIndex(null);
      setOptimistic((previous) =>
        previous.includes(pieceIndex) ? previous : [...previous, pieceIndex],
      );

      const nextStreak = streakRef.current + 1;
      streakRef.current = nextStreak;
      const completesArtwork = placedSet.size + 1 >= pieces.length;

      const boardRect = boardRef.current?.getBoundingClientRect();
      const geom = pieceGeometry[pieceIndex];

      if (flyFromRect && boardRect && geom && boardRect.width > 10) {
        const scaleX = boardRect.width / boardSvgW;
        const scaleY = boardRect.height / boardSvgH;
        const targetW = geom.viewBox.width * scaleX;
        const targetH = geom.viewBox.height * scaleY;
        const toX = boardRect.left + geom.viewBox.x * scaleX;
        const toY = boardRect.top + geom.viewBox.y * scaleY;
        const fromX = flyFromRect.left;
        const fromY = flyFromRect.top;
        const fromScale = targetW > 0 ? Math.max(0.55, Math.min(1.35, flyFromRect.width / targetW)) : 0.85;
        const midX = (fromX + toX) / 2;
        const midY = Math.min(fromY, toY) - 26;

        effectSeqRef.current += 1;
        const flyId = effectSeqRef.current;

        setInFlightIndices((prev) => (prev.includes(pieceIndex) ? prev : [...prev, pieceIndex]));
        setFlyingPieces((prev) => [
          ...prev.slice(-3),
          { id: flyId, pieceIndex, width: targetW, height: targetH, fromX, fromY, midX, midY, toX, toY, fromScale },
        ]);

        window.setTimeout(() => {
          if (!mountedRef.current) return;
          setInFlightIndices((prev) => prev.filter((idx) => idx !== pieceIndex));
          setFlyingPieces((prev) => prev.filter((item) => item.id !== flyId));
          triggerLandingEffects(pieceIndex, nextStreak, completesArtwork);
        }, 250);
      } else {
        triggerLandingEffects(pieceIndex, nextStreak, completesArtwork);
      }

      Promise.resolve(onSnap?.(puzzleIndex, pieceIndex))
        .then((result) => {
          if (!result?.ok && mountedRef.current) {
            setOptimistic((previous) => previous.filter((index) => index !== pieceIndex));
          }
        })
        .catch(() => {
          if (mountedRef.current) {
            setOptimistic((previous) => previous.filter((index) => index !== pieceIndex));
          }
        });
    },
    [boardSvgH, boardSvgW, onSnap, pieceGeometry, pieces.length, placedSet.size, puzzleIndex, triggerLandingEffects],
  );

  const calculatePoint = useCallback(
    (clientX, clientY) => {
      const current = dragRef.current;
      if (!current) return null;

      const left = clientX - current.grabX * current.boxW;
      const top = clientY - current.grabY * current.boxH - current.lift;
      const centerX = left + current.boxW / 2;
      const centerY = top + current.boxH / 2;
      const boardRect = boardRef.current?.getBoundingClientRect();
      const piece = pieces[current.pieceIndex];

      const overBoard = Boolean(
        boardRect &&
          centerX >= boardRect.left &&
          centerX <= boardRect.right &&
          centerY >= boardRect.top &&
          centerY <= boardRect.bottom,
      );

      const willSnap = Boolean(
        boardRect &&
          piece &&
          isWithinSnapTolerance({
            centerX,
            centerY,
            boardRect,
            cols,
            rows,
            col: piece.col,
            row: piece.row,
          }),
      );

      return { left, top, centerX, centerY, willSnap, overBoard };
    },
    [cols, rows, pieces],
  );

  const applyPoint = useCallback(
    (clientX, clientY, pointerType) => {
      const point = calculatePoint(clientX, clientY);
      if (!point) return;
      setDrag((previous) => {
        if (!previous) return previous;
        if (
          Math.abs(previous.left - point.left) < 0.25 &&
          Math.abs(previous.top - point.top) < 0.25 &&
          previous.willSnap === point.willSnap
        ) {
          return previous;
        }
        return {
          ...previous,
          left: point.left,
          top: point.top,
          willSnap: point.willSnap,
          pointerType: pointerType || previous.pointerType,
        };
      });
    },
    [calculatePoint],
  );

  const startActiveDrag = useCallback(
    (gesture, clientX, clientY) => {
      const boardRect = boardRef.current?.getBoundingClientRect();
      if (!boardRect || boardRect.width < 10) return;

      try {
        gesture.element?.setPointerCapture?.(gesture.pointerId);
      } catch {
        // Algunos navegadores antiguos no permiten capturar.
      }

      const scaleX = boardRect.width / boardSvgW;
      const scaleY = boardRect.height / boardSvgH;
      const geom = pieceGeometry[gesture.pieceIndex];
      const boxW = geom.viewBox.width * scaleX;
      const boxH = geom.viewBox.height * scaleY;
      const cellH = boardRect.height / rows;
      const lift = gesture.pointerType === 'touch' ? Math.min(54, Math.max(26, cellH * 0.55)) : 0;

      dragRef.current = {
        pieceIndex: gesture.pieceIndex,
        pointerId: gesture.pointerId,
        pointerType: gesture.pointerType,
        grabX: gesture.grabX,
        grabY: gesture.grabY,
        boxW,
        boxH,
        lift,
      };

      setSelectedPieceIndex(null);
      playSelectSound(muted);
      const initial = calculatePoint(clientX, clientY);
      setDrag({
        pieceIndex: gesture.pieceIndex,
        pointerId: gesture.pointerId,
        pointerType: gesture.pointerType,
        width: boxW,
        height: boxH,
        left: initial?.left ?? 0,
        top: initial?.top ?? 0,
        willSnap: Boolean(initial?.willSnap),
      });
    },
    [boardSvgH, boardSvgW, calculatePoint, muted, pieceGeometry, rows],
  );

  const handlePointerDown = useCallback(
    (event) => {
      if (locked || dragRef.current) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const pieceIndex = Number(event.currentTarget.dataset.pieceIndex);
      if (!Number.isInteger(pieceIndex)) return;
      const boardRect = boardRef.current?.getBoundingClientRect();
      if (!boardRect || boardRect.width < 10) return;

      const element = event.currentTarget;
      const rect = element.getBoundingClientRect();

      pendingGestureRef.current = {
        pieceIndex,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        startX: event.clientX,
        startY: event.clientY,
        grabX: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
        grabY: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
        element,
      };
    },
    [locked],
  );

  const handlePointerMove = useCallback(
    (event) => {
      const active = dragRef.current;
      if (active && active.pointerId === event.pointerId) {
        event.preventDefault();
        latestPointRef.current = { x: event.clientX, y: event.clientY, pointerType: event.pointerType };
        if (rafRef.current) return;
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = 0;
          const point = latestPointRef.current;
          if (!point) return;
          applyPoint(point.x, point.y, point.pointerType);
        });
        return;
      }

      const pending = pendingGestureRef.current;
      if (!pending || pending.pointerId !== event.pointerId) return;

      const dx = event.clientX - pending.startX;
      const dy = event.clientY - pending.startY;
      const dist = Math.hypot(dx, dy);

      if (pending.pointerType === 'mouse') {
        if (dist >= 5) {
          pendingGestureRef.current = null;
          event.preventDefault();
          startActiveDrag(pending, event.clientX, event.clientY);
        }
        return;
      }

      // En móvil con cuadrícula vertical: si la pieza NO estaba seleccionada, el deslizamiento
      // recorre suavemente la bandeja; si YA estaba seleccionada, arrastrar la levanta al cuadro.
      if (dist >= 10) {
        if (layout.isMobile && selectedPieceIndex !== pending.pieceIndex) {
          pendingGestureRef.current = null;
          return;
        }
        pendingGestureRef.current = null;
        event.preventDefault();
        startActiveDrag(pending, event.clientX, event.clientY);
      }
    },
    [applyPoint, layout.isMobile, selectedPieceIndex, startActiveDrag],
  );

  const finishDrag = useCallback(
    (event, cancelled) => {
      const pending = pendingGestureRef.current;
      if (pending && pending.pointerId === event.pointerId) {
        pendingGestureRef.current = null;
        if (!cancelled) {
          // Fue un toque limpio: seleccionar o deseleccionar la pieza para colocar tocando el cuadro
          playSelectSound(muted);
          setSelectedPieceIndex((prev) => (prev === pending.pieceIndex ? null : pending.pieceIndex));
        }
        return;
      }

      const current = dragRef.current;
      if (!current || current.pointerId !== event.pointerId) return;

      if (event.currentTarget?.hasPointerCapture?.(event.pointerId)) {
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          // Sin efecto.
        }
      }

      const point = cancelled ? null : calculatePoint(event.clientX, event.clientY);

      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      latestPointRef.current = null;
      dragRef.current = null;
      setDrag(null);

      if (cancelled) return;

      if (!point?.willSnap) {
        if (point?.overBoard) triggerMissFeedback();
        return;
      }

      commitSnap(current.pieceIndex);
    },
    [calculatePoint, commitSnap, muted, triggerMissFeedback],
  );

  const handlePointerUp = useCallback((event) => finishDrag(event, false), [finishDrag]);
  const handlePointerCancel = useCallback((event) => finishDrag(event, true), [finishDrag]);

  // Colocar la pieza seleccionada al tocar su silueta punteada en el cuadro
  const handleBoardClick = useCallback(
    (event) => {
      if (locked || selectedPieceIndex === null) return;
      const piece = pieces[selectedPieceIndex];
      const boardRect = boardRef.current?.getBoundingClientRect();
      if (!piece || !boardRect || placedSet.has(piece.index)) return;

      const snaps = isWithinSnapTolerance({
        centerX: event.clientX,
        centerY: event.clientY,
        boardRect,
        cols,
        rows,
        col: piece.col,
        row: piece.row,
        toleranceFactor: 0.68,
      });

      if (snaps) {
        const trayEl = trayRef.current?.querySelector(`[data-piece-index="${piece.index}"]`);
        const flyFromRect = trayEl ? trayEl.getBoundingClientRect() : null;
        commitSnap(piece.index, { flyFromRect });
      } else {
        triggerMissFeedback();
      }
    },
    [cols, commitSnap, locked, pieces, placedSet, rows, selectedPieceIndex, triggerMissFeedback],
  );

  const draggingPiece = drag ? pieces[drag.pieceIndex] : null;
  const draggingGeom = drag ? pieceGeometry[drag.pieceIndex] : null;
  const inFlightSet = useMemo(() => new Set(inFlightIndices), [inFlightIndices]);
  const placedSorted = useMemo(
    () => [...placedSet].filter((idx) => !inFlightSet.has(idx)).sort((a, b) => a - b),
    [placedSet, inFlightSet],
  );
  const romanOrder = toRomanNumeral(puzzleIndex + 1);
  const frameOuterW = layout.width + layout.frameChrome;
  const frameOuterH = layout.height + layout.frameChrome;

  return (
    <div ref={containerRef} className="flex min-h-0 flex-1 flex-col">
      {/* Escena arquitectónica de sala de museo: compacta arriba en móvil para dar gran altura a la bandeja */}
      <div className="museum-gallery-stage relative flex shrink-0 flex-col items-center justify-start gap-1.5 overflow-hidden px-2 pb-1.5 pt-2 sm:min-h-0 sm:flex-1 sm:justify-center sm:gap-2.5 sm:px-3 sm:py-2">
        {/* Riel dorado superior de galería + haz cálido de lámpara */}
        <div className="gallery-rail" aria-hidden="true" />
        <div className="gallery-spotlight-beam" aria-hidden="true" />

        {/* Partículas doradas flotantes sutiles de galería */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="museum-mote h-1.5 w-1.5" style={{ left: '12%', top: '26%', animationDelay: '0s' }} />
          <div className="museum-mote h-1.5 w-1.5" style={{ left: '88%', top: '22%', animationDelay: '1.8s' }} />
          <div className="museum-mote h-1 w-1" style={{ left: '24%', top: '72%', animationDelay: '3.4s' }} />
          <div className="museum-mote h-1.5 w-1.5" style={{ left: '78%', top: '68%', animationDelay: '2.4s' }} />
        </div>

        {/* Botón sutil de lupa para acercar/alejar en móvil y rompecabezas grandes */}
        <button
          type="button"
          onClick={() => setZoomed((prev) => !prev)}
          aria-label={zoomed ? 'Alejar cuadro' : 'Acercar cuadro'}
          aria-pressed={zoomed}
          className="absolute right-2.5 top-2 z-30 inline-flex items-center gap-1 rounded-full border border-gold-400/35 bg-ink-950/85 px-2.5 py-1 text-[10px] font-semibold text-gold-200 shadow-lg backdrop-blur-sm transition hover:border-gold-300/65 sm:right-4 sm:top-3.5 sm:py-1.5"
        >
          {zoomed ? <ZoomOut size={13} aria-hidden="true" /> : <ZoomIn size={13} aria-hidden="true" />}
          <span>{zoomed ? '1×' : 'Zoom'}</span>
        </button>

        {/* Pilastras clásicas estriadas a los lados en pantallas anchas */}
        <div aria-hidden="true" className="museum-pilaster pointer-events-none absolute inset-y-0 left-0 hidden w-7 xl:block" />
        <div aria-hidden="true" className="museum-pilaster pointer-events-none absolute inset-y-0 right-0 hidden w-7 xl:block" />

        {/* Ficha museográfica izquierda: Museo Hotel Jardines del Lago */}
        <div
          aria-hidden="true"
          className="gallery-wall-panel pointer-events-none absolute left-10 top-1/2 hidden w-[clamp(168px,17vw,240px)] -translate-y-[58%] flex-col items-center rounded-[3px] px-4 py-5 text-center lg:flex"
        >
          <MuseumTempleIcon className="h-7 w-10 text-gold-300/85" />
          <p className="mt-2.5 text-[9px] font-bold uppercase tracking-[0.26em] text-gold-400">
            Sala {romanOrder} · Museo
          </p>
          <span className="gold-line my-2.5 block h-px w-16" />
          <p className="font-display text-[1.35rem] font-semibold italic leading-tight text-cream-50">
            {hotelName}
          </p>
          <p className="mt-2 text-[10px] leading-relaxed text-cream-300/80">
            Colección nocturna de obras en exhibición
          </p>
          <span className="gold-line mt-3 block h-px w-12" />
          <span className="mt-2 text-[8px] font-semibold uppercase tracking-[0.24em] text-gold-300/60">
            Galería Principal
          </span>
        </div>

        {/* Ficha técnica derecha: Catálogo de la obra actual */}
        <div
          aria-hidden="true"
          className="gallery-wall-panel pointer-events-none absolute right-10 top-1/2 hidden w-[clamp(168px,17vw,240px)] -translate-y-[58%] flex-col items-center rounded-[3px] px-4 py-5 text-center lg:flex"
        >
          <span className="text-[9px] font-bold uppercase tracking-[0.26em] text-gold-400">
            Ficha de Obra
          </span>
          <span className="gold-line my-2.5 block h-px w-16" />
          <p className="font-display text-[1.3rem] font-semibold leading-snug text-cream-50">
            {puzzle.title}
          </p>
          <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-300/85">
            {cols} × {rows} · {puzzle.pieceCount} piezas
          </p>
          <div className="mt-3 rounded-full border border-gold-400/25 bg-ink-950/60 px-3 py-1 text-[10px] font-semibold text-cream-200">
            {placedSet.size} / {puzzle.pieceCount} encajadas
          </div>
          <span className="mt-2.5 text-[8px] font-semibold uppercase tracking-[0.22em] text-cream-400/60">
            Guía de contorno punteado
          </span>
        </div>

        {/* Barreras de terciopelo burdeos con postes de latón */}
        <VelvetStanchion className="pointer-events-none absolute bottom-1 left-10 hidden w-44 opacity-85 lg:block" />
        <VelvetStanchion className="pointer-events-none absolute bottom-1 right-10 hidden w-44 opacity-85 lg:block" />

        {/* Cables dorados que cuelgan el cuadro desde el riel superior */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[5px] z-10 flex justify-between"
          style={{ width: Math.max(120, frameOuterW * 0.68), height: '38%' }}
        >
          <div className="h-full w-px bg-gradient-to-b from-gold-300/70 via-gold-400/35 to-transparent" />
          <div className="h-full w-px bg-gradient-to-b from-gold-300/70 via-gold-400/35 to-transparent" />
        </div>

        {/* Conjunto: lámpara clásica de cuadro + marco tallado dorado */}
        <div className={`relative z-10 flex shrink-0 flex-col items-center ${missFeedback ? 'board-miss-shake' : ''}`}>
          <div className="gallery-lamp-assembly" aria-hidden="true">
            <div className="gallery-lamp-shade" />
            <div className="gallery-lamp-arms" />
          </div>

          <div
            className="museum-painting-frame relative z-10 shrink-0"
            style={{
              width: frameOuterW,
              height: frameOuterH,
            }}
          >
            {frameHitKey > 0 ? (
              <div
                key={`frame-hit-${frameHitKey}`}
                aria-hidden="true"
                className="museum-frame-hit pointer-events-none absolute inset-0 z-20 rounded-[4px]"
              />
            ) : null}
            <FrameCorner positionClass="left-0.5 top-0.5 sm:left-1 sm:top-1" />
            <FrameCorner positionClass="right-0.5 top-0.5 sm:right-1 sm:top-1" flip="scaleX(-1)" />
            <FrameCorner positionClass="bottom-0.5 left-0.5 sm:bottom-1 sm:left-1" flip="scaleY(-1)" />
            <FrameCorner positionClass="bottom-0.5 right-0.5 sm:bottom-1 sm:right-1" flip="scale(-1, -1)" />

            <div className="museum-passepartout">
              {/* Contenedor con scroll interno únicamente cuando Zoom está activo */}
              <div
                className={`relative h-full w-full rounded-[1px] bg-[#0a152b] ${
                  zoomed ? 'thin-scrollbar overflow-auto' : 'overflow-hidden'
                } ${selectedPieceIndex !== null ? 'cursor-crosshair ring-1 ring-gold-300/55' : ''}`}
              >
                <div
                  ref={boardRef}
                  onClick={handleBoardClick}
                  className={`relative select-none ${zoomed ? '' : 'touch-none'}`}
                  style={{
                    width: layout.width * zoomFactor,
                    height: layout.height * zoomFactor,
                  }}
                  role="group"
                  aria-label={`Tablero de ${puzzle.title}: ${placedSet.size} de ${puzzle.pieceCount} piezas colocadas.`}
                >
                  <svg
                    viewBox={`0 0 ${boardSvgW} ${boardSvgH}`}
                    className="h-full w-full"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <defs>
                      <pattern id={`${uid}-canvas`} width="14" height="14" patternUnits="userSpaceOnUse">
                        <rect width="14" height="14" fill="#0b172f" />
                        <path
                          d="M0 7H14M7 0V14"
                          stroke="rgba(240, 216, 158, 0.055)"
                          strokeWidth="0.7"
                        />
                      </pattern>
                      {placedSorted.map((index) => {
                        const geom = pieceGeometry[index];
                        if (!geom) return null;
                        return (
                          <clipPath key={`clip-${index}`} id={`${uid}-bclip-${index}`}>
                            <path d={geom.path} />
                          </clipPath>
                        );
                      })}
                    </defs>

                    {/* Lienzo oscuro con textura de tela */}
                    <rect x="0" y="0" width={boardSvgW} height={boardSvgH} fill={`url(#${uid}-canvas)`} />

                    {/* Contorno punteado único de todas las piezas (sin imagen guía ni pistas) */}
                    <path
                      d={dottedGridPath}
                      fill="none"
                      stroke="rgba(242, 213, 146, 0.58)"
                      strokeWidth="1.6"
                      strokeDasharray="4 4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                      className="puzzle-dotted-live"
                    />

                    {/* Borde punteado sutil del perímetro del lienzo */}
                    <rect
                      x="1"
                      y="1"
                      width={boardSvgW - 2}
                      height={boardSvgH - 2}
                      fill="none"
                      stroke="rgba(242, 213, 146, 0.28)"
                      strokeWidth="1.2"
                      strokeDasharray="4 5"
                      vectorEffect="non-scaling-stroke"
                    />

                    {/* Piezas ya encajadas (jigsaw real) */}
                    {placedSorted.map((index) => {
                      const geom = pieceGeometry[index];
                      if (!geom) return null;
                      return (
                        <g key={`placed-${index}`} className="piece-settle">
                          <image
                            href={imageUrl}
                            x="0"
                            y="0"
                            width={boardSvgW}
                            height={boardSvgH}
                            preserveAspectRatio="none"
                            clipPath={`url(#${uid}-bclip-${index})`}
                          />
                          <path
                            d={geom.path}
                            fill="none"
                            stroke="rgba(250, 236, 200, 0.28)"
                            strokeWidth="1.1"
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {/* Chispas doradas y micro-badges de acierto / racha */}
                  {snapEffects.map((fx) => (
                    <span key={fx.id} className="pointer-events-none">
                      <SparkleBurst xPct={fx.xPct} yPct={fx.yPct} compact={cols >= 8} />
                      <FloatingCallout
                        text={fx.callout}
                        xPct={fx.xPct}
                        yPct={Math.max(14, fx.yPct - 6)}
                        highlight={fx.highlight}
                      />
                    </span>
                  ))}

                  {/* Barrido dorado al completar la obra */}
                  {artworkFlash ? <div aria-hidden="true" className="gala-frame-sweep z-30" /> : null}

                  {placedSet.size === 0 && selectedPieceIndex === null ? (
                    <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-30 flex justify-center px-2">
                      <span className="rounded-full border border-gold-400/40 bg-ink-950/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-200 shadow-lg backdrop-blur-sm">
                        Toca o arrastra una pieza aquí
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Placa metálica remachada compacta en móvil (limpia, sin truncar subtítulo) y completa en escritorio */}
        <div className="museum-plaque relative z-10 shrink-0">
          <span className="absolute left-1.5 top-1 h-1 w-1 rounded-full bg-gold-200/75" aria-hidden="true" />
          <span className="absolute right-1.5 top-1 h-1 w-1 rounded-full bg-gold-200/75" aria-hidden="true" />
          <span className="absolute bottom-1 left-1.5 h-1 w-1 rounded-full bg-gold-200/75" aria-hidden="true" />
          <span className="absolute bottom-1 right-1.5 h-1 w-1 rounded-full bg-gold-200/75" aria-hidden="true" />
          <p className="max-w-full truncate font-display text-[13px] font-semibold leading-tight tracking-[0.02em] sm:text-[1rem]">
            Obra {romanOrder} · {puzzle.title}
            <span className="font-sans text-[11px] font-bold text-gold-200/90 sm:text-xs">
              {' '}· {puzzle.pieceCount} piezas
            </span>
          </p>
          <p className="hidden max-w-full truncate text-[8.5px] font-bold uppercase tracking-[0.22em] text-gold-200/80 sm:block">
            Museo · {hotelName}
          </p>
        </div>
      </div>

      {/* Bandeja inferior de terciopelo: en móvil ocupa todo el alto restante con cuadrícula de 4 columnas (2-3+ filas visibles) */}
      <section
        aria-label="Bandeja de piezas"
        className="velvet-tray relative z-10 flex min-h-0 flex-1 flex-col border-t border-gold-500/30 sm:flex-none sm:shrink-0"
      >
        <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-3">
          <div className="mb-1.5 flex shrink-0 items-center justify-between gap-2">
            {selectedPieceIndex !== null ? (
              <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-full border border-gold-300/55 bg-gold-500/18 px-3 py-1 shadow-[0_0_18px_-6px_rgba(240,216,158,0.65)]">
                <p className="truncate text-[11px] font-semibold text-gold-100">
                  ¡Pieza lista! Toca su silueta en el cuadro
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedPieceIndex(null)}
                  className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider text-cream-100 hover:text-gold-200"
                >
                  <X size={12} aria-hidden="true" />
                  Quitar
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  <Layers size={14} className="text-gold-400" aria-hidden="true" />
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-cream-200">
                    Piezas
                    <span className="ml-1.5 font-sans font-extrabold tracking-normal text-gold-300 tabular-nums">
                      {remainingPieces.length}
                    </span>
                  </h2>
                </div>
                <p className="flex items-center gap-1 truncate text-[10px] font-medium text-cream-300/90">
                  <Hand size={12} className="shrink-0 text-gold-300" aria-hidden="true" />
                  <span className="sm:hidden">Toca una pieza y luego su lugar</span>
                  <span className="hidden sm:inline">Toca una pieza o arrástrala arriba</span>
                </p>
              </>
            )}
          </div>

          {remainingPieces.length > 0 ? (
            <div
              ref={trayRef}
              className="thin-scrollbar grid min-h-0 flex-1 grid-cols-4 content-start place-items-center gap-x-2 gap-y-2.5 overflow-y-auto overscroll-y-contain touch-pan-y rounded-2xl border border-gold-500/20 bg-ink-950/70 px-2.5 pb-[max(2.25rem,env(safe-area-inset-bottom))] pt-2.5 sm:flex sm:max-h-[clamp(132px,24dvh,210px)] sm:flex-none sm:flex-wrap sm:items-center sm:justify-start sm:gap-2.5 sm:pb-2.5"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              {remainingPieces.map((piece, idx) => (
                <TrayPieceButton
                  key={piece.index}
                  pieceIndex={piece.index}
                  enterDelayMs={Math.min(idx, 15) * 22}
                  totalPieces={pieces.length}
                  geom={pieceGeometry[piece.index]}
                  imageUrl={imageUrl}
                  boardSvgW={boardSvgW}
                  boardSvgH={boardSvgH}
                  clipId={`${uid}-tray-${piece.index}`}
                  isDragging={drag?.pieceIndex === piece.index}
                  isSelected={selectedPieceIndex === piece.index}
                  locked={locked}
                  isMobile={layout.isMobile}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerCancel}
                />
              ))}
            </div>
          ) : (
            <div className="flex h-[72px] items-center justify-center rounded-xl border border-gold-500/20 bg-gold-500/5 text-xs font-medium text-gold-200">
              {locked && placedSet.size < pieces.length
                ? 'Tablero bloqueado'
                : 'Todas las piezas están en su lugar'}
            </div>
          )}
        </div>
      </section>

      {/* Piezas volando en arco suave desde la bandeja hacia el cuadro */}
      {flyingPieces.map((item) => {
        const geom = pieceGeometry[item.pieceIndex];
        if (!geom) return null;
        return createPortal(
          <div
            key={`fly-${item.id}`}
            aria-hidden="true"
            className="piece-flying"
            style={{
              width: item.width,
              height: item.height,
              '--from-x': `${item.fromX}px`,
              '--from-y': `${item.fromY}px`,
              '--mid-x': `${item.midX}px`,
              '--mid-y': `${item.midY}px`,
              '--to-x': `${item.toX}px`,
              '--to-y': `${item.toY}px`,
              '--from-scale': item.fromScale,
            }}
          >
            <JigsawPieceSvg
              imageUrl={imageUrl}
              path={geom.path}
              viewBox={geom.viewBox}
              boardSvgW={boardSvgW}
              boardSvgH={boardSvgH}
              clipId={`${uid}-fly-${item.id}`}
              className="h-full w-full"
              strokeColor="#fff2c2"
              strokeWidth={3.2}
            />
          </div>,
          document.body,
        );
      })}

      {/* Pieza jigsaw flotante bajo el dedo/puntero */}
      {drag && draggingPiece && draggingGeom
        ? createPortal(
            <div
              aria-hidden="true"
              className="piece-floating"
              style={{
                width: drag.width,
                height: drag.height,
                transform: `translate3d(${drag.left}px, ${drag.top}px, 0)`,
              }}
            >
              <JigsawPieceSvg
                imageUrl={imageUrl}
                path={draggingGeom.path}
                viewBox={draggingGeom.viewBox}
                boardSvgW={boardSvgW}
                boardSvgH={boardSvgH}
                clipId={`${uid}-drag-${draggingPiece.index}`}
                className="h-full w-full drop-shadow-[0_18px_24px_rgba(0,0,0,0.75)]"
                strokeColor="rgba(248, 233, 200, 0.7)"
                strokeWidth={2.6}
              />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
