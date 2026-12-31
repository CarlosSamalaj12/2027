import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Flame, Lightbulb, RotateCcw, Timer, Volume2, VolumeX } from 'lucide-react';
import { FloatingCallout, SparkleBurst } from '../../../components/GameEffects.jsx';
import {
  HIGHLIGHT_COLORS,
  WORDSEARCH_SIZES,
  WORDSEARCH_THEMES,
  computeSelectionLine,
  generateWordSearchBoard,
} from '../utils/wordsearchEngine.js';
import { formatTimer } from '../../memory/utils/memoryDeck.js';
import {
  playFlipSound,
  playMatchSound,
  playMismatchSound,
  playSelectSound,
  playWinSound,
} from '../../memory/utils/memoryAudio.js';

function cellKey(r, c) {
  return `${r},${c}`;
}

/**
 * Tablero interactivo de Sopa de Letras (ratón + táctil + teclado):
 * - Arrastre con Pointer Events (elementFromPoint) para seleccionar en 8 direcciones.
 * - Validación directa e inversa, colores persistentes por palabra encontrada, lista tachada.
 * - Botón Pista que ilumina brevemente la primera letra y dirección de una palabra pendiente.
 */
export function WordSearchBoard({
  gridSize = 10,
  words = [],
  boardSeed = 'museo-sopa-1',
  theme = 'museo',
  serverFoundWords = [],
  serverHintsUsed = 0,
  serverElapsedMs = 0,
  locked = false,
  practiceMode = false,
  onPracticeChange = null,
  onPracticeShuffle = null,
  onWordFound = null,
  onComplete = null,
}) {
  const board = useMemo(
    () => generateWordSearchBoard({ size: gridSize, words, seed: boardSeed }),
    [gridSize, words, boardSeed],
  );

  const [foundWords, setFoundWords] = useState(serverFoundWords);
  const [hintsUsed, setHintsUsed] = useState(serverHintsUsed);
  const [hintInfo, setHintInfo] = useState(null); // { key, word, dirName }
  const [selectionStart, setSelectionStart] = useState(null);
  const [selectionCells, setSelectionCells] = useState([]);
  const [missShake, setMissShake] = useState(false);
  const [startedAt, setStartedAt] = useState(null);
  const [elapsedMs, setElapsedMs] = useState(serverElapsedMs);
  const [completed, setCompleted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [streak, setStreak] = useState(0);
  const [wordBurst, setWordBurst] = useState(null);

  const baseElapsedRef = useRef(serverElapsedMs);
  const draggingRef = useRef(false);
  const startCellRef = useRef(null);
  const currentCellsRef = useRef([]);
  const hintTimerRef = useRef(0);
  const missTimerRef = useRef(0);
  const burstTimerRef = useRef(0);
  const completedFiredRef = useRef(false);

  useEffect(() => {
    window.clearTimeout(hintTimerRef.current);
    window.clearTimeout(missTimerRef.current);
    window.clearTimeout(burstTimerRef.current);
    draggingRef.current = false;
    startCellRef.current = null;
    currentCellsRef.current = [];
    completedFiredRef.current = false;
    const initialElapsed = Math.max(0, Number(serverElapsedMs) || 0);
    baseElapsedRef.current = initialElapsed;
    setFoundWords(serverFoundWords);
    setHintsUsed(serverHintsUsed);
    setHintInfo(null);
    setSelectionStart(null);
    setSelectionCells([]);
    setStreak(0);
    setWordBurst(null);
    setStartedAt(null);
    setElapsedMs(initialElapsed);
    setCompleted(words.length > 0 && serverFoundWords.length >= words.length);
  }, [boardSeed, gridSize, theme, words.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!startedAt && serverElapsedMs > baseElapsedRef.current) {
      baseElapsedRef.current = serverElapsedMs;
      setElapsedMs(serverElapsedMs);
    }
    if (serverHintsUsed > 0) {
      setHintsUsed((prev) => Math.max(prev, serverHintsUsed));
    }
  }, [serverElapsedMs, serverHintsUsed, startedAt]);

  useEffect(() => {
    if (!Array.isArray(serverFoundWords) || serverFoundWords.length === 0) return;
    setFoundWords((prev) => {
      const merged = new Set([...prev, ...serverFoundWords]);
      return merged.size === prev.length ? prev : [...merged];
    });
    if (words.length > 0 && serverFoundWords.length >= words.length) setCompleted(true);
  }, [serverFoundWords, words.length]);

  useEffect(() => () => {
    window.clearTimeout(hintTimerRef.current);
    window.clearTimeout(missTimerRef.current);
    window.clearTimeout(burstTimerRef.current);
  }, []);

  useEffect(() => {
    if (!startedAt || completed || locked) return undefined;
    const id = window.setInterval(() => {
      setElapsedMs(baseElapsedRef.current + (Date.now() - startedAt));
    }, 250);
    return () => window.clearInterval(id);
  }, [startedAt, completed, locked]);

  const foundSet = useMemo(() => new Set(foundWords), [foundWords]);

  // Mapa celda -> color persistente de la palabra encontrada
  const foundCellStyles = useMemo(() => {
    const map = new Map();
    for (const placement of board.placements) {
      if (!foundSet.has(placement.word)) continue;
      const color = HIGHLIGHT_COLORS[placement.colorIndex % HIGHLIGHT_COLORS.length];
      for (const cell of placement.cells) {
        map.set(cellKey(cell.r, cell.c), color);
      }
    }
    return map;
  }, [board.placements, foundSet]);

  const placementByWord = useMemo(
    () => new Map(board.placements.map((p) => [p.word, p])),
    [board.placements],
  );

  const selectedSet = useMemo(
    () => new Set(selectionCells.map((cell) => cellKey(cell.r, cell.c))),
    [selectionCells],
  );

  const previewWord = useMemo(
    () => selectionCells.map(({ r, c }) => board.grid[r]?.[c] || '').join(''),
    [board.grid, selectionCells],
  );

  const evaluateSelection = useCallback(
    (cells) => {
      if (!cells || cells.length < 2) return;
      const forward = cells.map(({ r, c }) => board.grid[r]?.[c] || '').join('');
      const backward = [...forward].reverse().join('');

      const matchedPlacement = board.placements.find(
        (p) => !foundSet.has(p.word) && (p.word === forward || p.word === backward),
      );

      if (!matchedPlacement) {
        if (cells.length >= 3) {
          setStreak(0);
          playMismatchSound(muted);
          setMissShake(true);
          window.clearTimeout(missTimerRef.current);
          missTimerRef.current = window.setTimeout(() => setMissShake(false), 260);
        }
        return;
      }

      const now = Date.now();
      const effectiveStart = startedAt || now;
      if (!startedAt) setStartedAt(now);
      const currentElapsed = baseElapsedRef.current + (now - effectiveStart);
      setElapsedMs(currentElapsed);

      const nextFound = [...foundWords, matchedPlacement.word];
      const nextStreak = streak + 1;
      setFoundWords(nextFound);
      setStreak(nextStreak);
      setHintInfo(null);

      // Ola luminosa secuencial y chispas centradas en la palabra descubierta
      const cellOrder = new Map();
      let sumR = 0;
      let sumC = 0;
      matchedPlacement.cells.forEach((cell, idx) => {
        cellOrder.set(cellKey(cell.r, cell.c), idx);
        sumR += cell.r;
        sumC += cell.c;
      });
      const nCells = Math.max(1, matchedPlacement.cells.length);
      const centerX = Math.min(88, Math.max(12, ((sumC / nCells + 0.5) / board.size) * 100));
      const centerY = Math.min(88, Math.max(12, ((sumR / nCells + 0.5) / board.size) * 100));
      const didComplete = nextFound.length >= board.placements.length;
      setWordBurst({
        id: Date.now(),
        word: matchedPlacement.word,
        cellOrder,
        centerX,
        centerY,
        callout: didComplete
          ? '¡Todas encontradas!'
          : nextStreak >= 2
            ? `¡${matchedPlacement.word} · ×${nextStreak}!`
            : `¡${matchedPlacement.word}!`,
        highlight: didComplete || nextStreak >= 2,
      });
      window.clearTimeout(burstTimerRef.current);
      burstTimerRef.current = window.setTimeout(() => setWordBurst(null), 980);

      try {
        navigator.vibrate?.(didComplete ? [18, 35, 28] : 15);
      } catch {
        // Opcional.
      }

      if (didComplete) {
        setCompleted(true);
        playWinSound(muted);
        if (!completedFiredRef.current) {
          completedFiredRef.current = true;
          onComplete?.({
            foundCount: nextFound.length,
            totalWords: board.placements.length,
            hintsUsed,
            elapsedMs: currentElapsed,
          });
        }
      } else {
        playMatchSound(muted);
      }

      onWordFound?.({
        word: matchedPlacement.word,
        hintsUsed,
        elapsedMs: currentElapsed,
      });
    },
    [board.grid, board.placements, board.size, foundSet, foundWords, hintsUsed, muted, onComplete, onWordFound, startedAt, streak],
  );

  const startDragAt = useCallback(
    (r, c) => {
      if (locked || completed) return;
      if (!startedAt) setStartedAt(Date.now());
      playFlipSound(muted);
      draggingRef.current = true;
      startCellRef.current = { r, c };
      const initial = [{ r, c }];
      currentCellsRef.current = initial;
      setSelectionStart({ r, c });
      setSelectionCells(initial);
    },
    [completed, locked, muted, startedAt],
  );

  const updateDragFromPoint = useCallback(
    (clientX, clientY) => {
      if (!draggingRef.current || !startCellRef.current) return;
      const el = document.elementFromPoint(clientX, clientY);
      const cellEl = el?.closest?.('[data-ws-row][data-ws-col]');
      if (!cellEl) return;
      const r = Number(cellEl.getAttribute('data-ws-row'));
      const c = Number(cellEl.getAttribute('data-ws-col'));
      if (!Number.isInteger(r) || !Number.isInteger(c)) return;
      const line = computeSelectionLine(startCellRef.current, { r, c });
      if (line.length !== currentCellsRef.current.length) {
        playSelectSound(muted);
      }
      currentCellsRef.current = line;
      setSelectionCells(line);
    },
    [muted],
  );

  const endDrag = useCallback(() => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const finalCells = currentCellsRef.current;
    startCellRef.current = null;
    currentCellsRef.current = [];
    setSelectionStart(null);
    setSelectionCells([]);
    evaluateSelection(finalCells);
  }, [evaluateSelection]);

  // Cierra el arrastre aunque el dedo o ratón se suelte fuera del tablero.
  useEffect(() => {
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, [endDrag]);

  // Soporte de teclado: Enter/Espacio fija inicio, luego Enter/Espacio en la última letra valida la palabra
  const handleCellKeyDown = useCallback(
    (event, r, c) => {
      if (locked || completed) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!selectionStart) {
        if (!startedAt) setStartedAt(Date.now());
        setSelectionStart({ r, c });
        setSelectionCells([{ r, c }]);
        playFlipSound(muted);
      } else {
        const line = computeSelectionLine(selectionStart, { r, c });
        setSelectionStart(null);
        setSelectionCells([]);
        evaluateSelection(line);
      }
    },
    [completed, evaluateSelection, locked, muted, selectionStart, startedAt],
  );

  const triggerHint = useCallback(() => {
    if (locked || completed) return;
    const pending = board.placements.find((p) => !foundSet.has(p.word));
    if (!pending) return;

    if (!startedAt) setStartedAt(Date.now());
    setHintsUsed((prev) => prev + 1);
    setHintInfo({
      key: cellKey(pending.start.r, pending.start.c),
      word: pending.word,
      dirName: pending.dirName,
    });
    playFlipSound(muted);

    window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setHintInfo(null), 2800);
  }, [board.placements, completed, foundSet, locked, muted, startedAt]);

  const fontSizeClass =
    board.size >= 15
      ? 'text-[clamp(0.64rem,2.2vw,0.92rem)]'
      : board.size >= 12
        ? 'text-[clamp(0.75rem,2.6vw,1.05rem)]'
        : 'text-[clamp(0.86rem,3vw,1.18rem)]';

  return (
    <div className="museum-gallery-stage relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="gallery-rail" aria-hidden="true" />

      {/* HUD superior */}
      <div className="relative z-10 mx-auto w-full max-w-5xl shrink-0 px-3 pb-1.5 pt-2 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gold-400/25 bg-ink-950/75 px-3 py-2 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-3.5 sm:gap-5">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-cream-400">Palabras</p>
              <p className="font-sans text-lg font-extrabold leading-none text-gold-200 tabular-nums sm:text-xl">
                {foundWords.length}/{board.placements.length}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <Timer size={14} className="text-gold-400" aria-hidden="true" />
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-cream-400">Tiempo</p>
                <p className="font-sans text-lg font-extrabold leading-none text-cream-50 tabular-nums sm:text-xl">
                  {formatTimer(elapsedMs)}
                </p>
              </div>
            </div>
            {previewWord.length > 0 ? (
              <span className="animate-ws-select rounded-full border border-gold-300/60 bg-gold-500/20 px-3 py-1 font-mono text-xs font-bold tracking-[0.18em] text-gold-100">
                {previewWord}
              </span>
            ) : hintInfo ? (
              <span className="rounded-full border border-gold-300/50 bg-gold-500/15 px-3 py-1 text-[11px] font-semibold text-gold-200">
                Pista: <strong>{hintInfo.word}</strong> ({hintInfo.dirName})
              </span>
            ) : streak >= 2 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-gold-300/45 bg-gold-500/20 px-2.5 py-1 text-[11px] font-bold text-gold-200">
                <Flame size={12} aria-hidden="true" />
                Racha ×{streak}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={triggerHint}
              disabled={locked || completed}
              className="btn-secondary !min-h-[34px] !gap-1.5 !border-gold-400/45 !px-2.5 !py-1 !text-xs !text-gold-200"
            >
              <Lightbulb size={13} aria-hidden="true" />
              Pista{hintsUsed > 0 ? ` (${hintsUsed})` : ''}
            </button>

            <button
              type="button"
              onClick={() => setMuted((prev) => !prev)}
              aria-label={muted ? 'Activar sonidos' : 'Silenciar sonidos'}
              aria-pressed={muted}
              className="btn-secondary !min-h-[34px] !px-2.5 !py-1 !text-xs"
            >
              {muted ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
            </button>

            {practiceMode && onPracticeShuffle ? (
              <button
                type="button"
                onClick={onPracticeShuffle}
                className="btn-secondary !min-h-[34px] !gap-1 !px-2.5 !py-1 !text-xs"
              >
                <RotateCcw size={13} aria-hidden="true" />
                Mezclar
              </button>
            ) : null}
          </div>
        </div>

        {/* Selectores de tema y tamaño en modo práctica */}
        {practiceMode && onPracticeChange ? (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            {Object.values(WORDSEARCH_THEMES).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => onPracticeChange({ theme: t.key, gridSize })}
                aria-pressed={theme === t.key}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  theme === t.key
                    ? 'border-gold-300/75 bg-gold-500/20 text-gold-100'
                    : 'border-cream-50/10 bg-ink-950/60 text-cream-300 hover:border-gold-400/40'
                }`}
              >
                {t.label}
              </button>
            ))}
            <span aria-hidden="true" className="mx-1 h-4 w-px bg-cream-50/15" />
            {Object.values(WORDSEARCH_SIZES).map((s) => (
              <button
                key={s.size}
                type="button"
                onClick={() => onPracticeChange({ theme, gridSize: s.size })}
                aria-pressed={Number(gridSize) === s.size}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  Number(gridSize) === s.size
                    ? 'border-gold-300/75 bg-gold-500/20 text-gold-100'
                    : 'border-cream-50/10 bg-ink-950/60 text-cream-300 hover:border-gold-400/40'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Área principal: Tablero + Lista de palabras */}
      <div
        className="thin-scrollbar relative z-10 mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col items-center gap-3 overflow-y-auto overscroll-y-contain touch-pan-y px-3 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-1 sm:px-5 lg:flex-row lg:items-start lg:justify-center lg:gap-6"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {/* Cuadrícula enmarcada */}
        <div
          className={`gold-frame relative w-full max-w-[min(94vw,540px)] shrink-0 ${missShake ? 'board-miss-shake' : ''}`}
          onPointerMove={(e) => {
            if (draggingRef.current) {
              e.preventDefault();
              updateDragFromPoint(e.clientX, e.clientY);
            }
          }}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {wordBurst ? (
            <span key={wordBurst.id} className="pointer-events-none">
              <SparkleBurst xPct={wordBurst.centerX} yPct={wordBurst.centerY} />
              <FloatingCallout
                text={wordBurst.callout}
                xPct={wordBurst.centerX}
                yPct={Math.max(12, wordBurst.centerY - 8)}
                highlight={wordBurst.highlight}
              />
            </span>
          ) : null}

          <div
            role="grid"
            aria-label={`Sopa de letras ${board.size} por ${board.size}`}
            className="grid aspect-square w-full touch-none select-none gap-[2px] rounded-[4px] bg-[#09142a] p-1.5 sm:gap-1 sm:p-2"
            style={{ gridTemplateColumns: `repeat(${board.size}, minmax(0, 1fr))` }}
          >
            {board.grid.map((rowArr, r) =>
              rowArr.map((letter, c) => {
                const key = cellKey(r, c);
                const isSelected = selectedSet.has(key);
                const foundColor = foundCellStyles.get(key);
                const isHint = hintInfo?.key === key;
                const waveIndex = wordBurst?.cellOrder?.get(key);
                const isWaveHit = waveIndex !== undefined;

                const style = isSelected
                  ? {
                      backgroundColor: 'rgba(246, 220, 156, 0.42)',
                      borderColor: '#fff2c2',
                      color: '#fffdf7',
                    }
                  : foundColor
                    ? {
                        backgroundColor: foundColor.bg,
                        borderColor: foundColor.border,
                        color: foundColor.text,
                        ...(isWaveHit ? { '--cell-delay': `${waveIndex * 42}ms` } : {}),
                      }
                    : undefined;

                return (
                  <button
                    key={key}
                    type="button"
                    data-ws-row={r}
                    data-ws-col={c}
                    disabled={locked}
                    aria-label={`Fila ${r + 1}, columna ${c + 1}, letra ${letter}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      startDragAt(r, c);
                    }}
                    onKeyDown={(e) => handleCellKeyDown(e, r, c)}
                    style={style}
                    className={`flex items-center justify-center rounded-[5px] border border-cream-50/10 bg-ink-900/80 font-bold uppercase leading-none text-cream-100 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-gold-300 ${fontSizeClass} ${
                      isSelected ? 'animate-ws-select scale-105 shadow-[0_0_14px_rgba(240,216,158,0.55)]' : ''
                    } ${foundColor ? 'animate-ws-found' : ''} ${
                      isHint ? 'animate-pulse !border-gold-200 !bg-gold-400/50 !text-ink-950 ring-2 ring-gold-200' : ''
                    }`}
                  >
                    {letter}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        {/* Lista de palabras objetivo (panel inferior en móvil, lateral en escritorio) */}
        <aside
          aria-label="Palabras por encontrar"
          className="glass-panel w-full max-w-[min(94vw,540px)] shrink-0 rounded-[22px] p-3.5 lg:w-64 lg:max-w-none lg:p-4"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-400">
              Palabras objetivo
            </p>
            <span className="text-[11px] font-semibold text-cream-300">
              {board.placements.length - foundWords.length} restantes
            </span>
          </div>

          <ul className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-1.5">
            {board.placements.map((placement) => {
              const isFound = foundSet.has(placement.word);
              const isJustHit = wordBurst?.word === placement.word;
              const color = HIGHLIGHT_COLORS[placement.colorIndex % HIGHLIGHT_COLORS.length];
              return (
                <li
                  key={placement.word}
                  className={`inline-flex items-center justify-between gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-[0.06em] transition lg:w-full lg:rounded-xl lg:py-1.5 ${
                    isFound
                      ? 'border-gold-400/35 bg-ink-950/60 text-cream-400 line-through'
                      : 'border-cream-50/10 bg-ink-950/45 text-cream-100'
                  } ${isJustHit ? 'animate-ws-word-hit' : ''}`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: isFound ? color.dot : 'rgba(226, 190, 118, 0.3)' }}
                      aria-hidden="true"
                    />
                    {placement.word}
                  </span>
                  {isFound ? <Check size={13} className="shrink-0 text-success" aria-hidden="true" /> : null}
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </div>
  );
}
