import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Flame, RotateCcw, Timer, Volume2, VolumeX } from 'lucide-react';
import { assetUrl } from '../../../services/api.js';
import { FloatingCallout, SparkleBurst } from '../../../components/GameEffects.jsx';
import {
  MEMORY_DIFFICULTIES,
  buildMemoryDeck,
  formatTimer,
  getBestRecord,
  saveBestRecord,
} from '../utils/memoryDeck.js';
import {
  playFlipSound,
  playMatchSound,
  playMismatchSound,
  playWinSound,
} from '../utils/memoryAudio.js';
import { RelicIcon } from './RelicIcon.jsx';

const MISMATCH_DELAY_MS = 800;

/**
 * Tablero de Memoria (Memotest) con temática de museo, flip 3D, teclado accesible,
 * temporizador desde el primer clic, Web Audio API y sincronización multijugador.
 */
export function MemoryBoard({
  difficulty = 'medium',
  totalPairs = 8,
  cols = 4,
  deckSeed = 'museo-memoria-1',
  customCards = [],
  serverMatchedPairs = [],
  serverMoves = 0,
  serverElapsedMs = 0,
  locked = false,
  practiceMode = false,
  onPracticeDifficultyChange = null,
  onPracticeReset = null,
  onMove = null,
  onComplete = null,
}) {
  const deck = useMemo(
    () => buildMemoryDeck(totalPairs, deckSeed, customCards),
    [totalPairs, deckSeed, customCards],
  );

  const [flippedKeys, setFlippedKeys] = useState([]);
  const [mismatchKeys, setMismatchKeys] = useState([]);
  const [localMatched, setLocalMatched] = useState(serverMatchedPairs);
  const [moves, setMoves] = useState(serverMoves);
  const [streak, setStreak] = useState(0);
  const [startedAt, setStartedAt] = useState(null);
  const [elapsedMs, setElapsedMs] = useState(serverElapsedMs);
  const [completed, setCompleted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [bestRecord, setBestRecord] = useState(() => getBestRecord(difficulty));
  const [matchBurst, setMatchBurst] = useState(null);
  const [victoryWave, setVictoryWave] = useState(false);

  const baseElapsedRef = useRef(serverElapsedMs);
  const comparingRef = useRef(false);
  const mismatchTimerRef = useRef(0);
  const burstTimerRef = useRef(0);
  const completedFiredRef = useRef(false);

  // Reiniciar estado local cuando cambia la ronda, semilla o dificultad.
  useEffect(() => {
    window.clearTimeout(mismatchTimerRef.current);
    window.clearTimeout(burstTimerRef.current);
    comparingRef.current = false;
    completedFiredRef.current = false;
    const initialElapsed = Math.max(0, Number(serverElapsedMs) || 0);
    baseElapsedRef.current = initialElapsed;
    setFlippedKeys([]);
    setMismatchKeys([]);
    setLocalMatched(serverMatchedPairs);
    setMoves(serverMoves);
    setStreak(0);
    setMatchBurst(null);
    setVictoryWave(false);
    setStartedAt(null);
    setElapsedMs(initialElapsed);
    setCompleted(serverMatchedPairs.length >= totalPairs);
    setBestRecord(getBestRecord(difficulty));
  }, [deckSeed, difficulty, totalPairs]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sincroniza parejas, movimientos y tiempo ya guardados en el servidor al recargar.
  useEffect(() => {
    if (!startedAt && serverElapsedMs > baseElapsedRef.current) {
      baseElapsedRef.current = serverElapsedMs;
      setElapsedMs(serverElapsedMs);
    }
    if (serverMoves > 0) {
      setMoves((prev) => Math.max(prev, serverMoves));
    }
  }, [serverElapsedMs, serverMoves, startedAt]);

  useEffect(() => {
    if (!Array.isArray(serverMatchedPairs) || serverMatchedPairs.length === 0) return;
    setLocalMatched((prev) => {
      const merged = new Set([...prev, ...serverMatchedPairs]);
      return merged.size === prev.length ? prev : [...merged].sort((a, b) => a - b);
    });
    if (serverMatchedPairs.length >= totalPairs) setCompleted(true);
  }, [serverMatchedPairs, totalPairs]);

  useEffect(
    () => () => {
      window.clearTimeout(mismatchTimerRef.current);
      window.clearTimeout(burstTimerRef.current);
    },
    [],
  );

  // Temporizador activo desde el primer clic hasta completar todas las parejas o bloquearse.
  useEffect(() => {
    if (!startedAt || completed || locked) return undefined;
    const id = window.setInterval(() => {
      setElapsedMs(baseElapsedRef.current + (Date.now() - startedAt));
    }, 250);
    return () => window.clearInterval(id);
  }, [startedAt, completed, locked]);

  const matchedSet = useMemo(() => new Set(localMatched), [localMatched]);

  const handleCardSelect = useCallback(
    (card) => {
      if (locked || completed || comparingRef.current) return;
      if (matchedSet.has(card.pairId)) return;
      if (flippedKeys.includes(card.cardKey)) return;

      const now = Date.now();
      const effectiveStart = startedAt || now;
      if (!startedAt) setStartedAt(now);

      playFlipSound(muted);

      if (flippedKeys.length === 0) {
        setFlippedKeys([card.cardKey]);
        return;
      }

      if (flippedKeys.length === 1) {
        const firstCard = deck.find((item) => item.cardKey === flippedKeys[0]);
        if (!firstCard) return;

        const nextFlipped = [firstCard.cardKey, card.cardKey];
        setFlippedKeys(nextFlipped);
        comparingRef.current = true;

        const nextMoves = moves + 1;
        setMoves(nextMoves);
        const currentElapsed = baseElapsedRef.current + (now - effectiveStart);
        setElapsedMs(currentElapsed);

        if (firstCard.pairId === card.pairId) {
          const nextMatched = [...new Set([...localMatched, card.pairId])].sort((a, b) => a - b);
          const nextStreak = streak + 1;
          setLocalMatched(nextMatched);
          setStreak(nextStreak);
          setFlippedKeys([]);
          comparingRef.current = false;

          const didComplete = nextMatched.length >= totalPairs;
          const burstId = Date.now();
          setMatchBurst({
            id: burstId,
            keys: [firstCard.cardKey, card.cardKey],
            callout: didComplete
              ? '¡Tablero completo!'
              : nextStreak >= 2
                ? `¡Racha ×${nextStreak}!`
                : '¡Pareja!',
            highlight: didComplete || nextStreak >= 2,
          });
          window.clearTimeout(burstTimerRef.current);
          burstTimerRef.current = window.setTimeout(() => setMatchBurst(null), 950);

          if (didComplete) {
            setCompleted(true);
            setVictoryWave(true);
            playWinSound(muted);
            const saved = saveBestRecord(difficulty, { moves: nextMoves, elapsedMs: currentElapsed });
            setBestRecord(saved.record);
            if (!completedFiredRef.current) {
              completedFiredRef.current = true;
              onComplete?.({
                moves: nextMoves,
                elapsedMs: currentElapsed,
                bestRecord: saved.record,
                isNewBest: saved.isNewBest,
              });
            }
          } else {
            playMatchSound(muted);
          }

          // Solo sincronizamos al encontrar pareja (o completar), enviando el total acumulado de movimientos.
          onMove?.({ pairId: card.pairId, matched: true, moves: nextMoves, elapsedMs: currentElapsed });
        } else {
          setStreak(0);
          setMismatchKeys(nextFlipped);
          playMismatchSound(muted);

          mismatchTimerRef.current = window.setTimeout(() => {
            setFlippedKeys([]);
            setMismatchKeys([]);
            comparingRef.current = false;
          }, MISMATCH_DELAY_MS);
        }
      }
    },
    [
      completed,
      deck,
      difficulty,
      flippedKeys,
      localMatched,
      locked,
      matchedSet,
      moves,
      muted,
      onComplete,
      onMove,
      startedAt,
      streak,
      totalPairs,
    ],
  );

  // En móvil vertical para Difícil (6x4 = 24 cartas) usamos 4 columnas x 6 filas para que sean cómodas al tacto
  const gridColsClass =
    cols === 6
      ? 'grid-cols-4 sm:grid-cols-6 max-w-[780px]'
      : 'grid-cols-4 max-w-[540px]';

  return (
    <div className="museum-gallery-stage relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="gallery-rail" aria-hidden="true" />

      {/* Cabecera HUD del Memotest */}
      <div className="relative z-10 mx-auto w-full max-w-4xl shrink-0 px-3 pb-1.5 pt-2.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gold-400/25 bg-ink-950/75 px-3 py-2 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-cream-400">Parejas</p>
              <p className="font-sans text-lg font-extrabold leading-none text-gold-200 tabular-nums sm:text-xl">
                {localMatched.length}/{totalPairs}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-cream-400">Movimientos</p>
              <p className="font-sans text-lg font-extrabold leading-none text-cream-50 tabular-nums sm:text-xl">
                {moves}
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
            {streak >= 2 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-gold-300/45 bg-gold-500/20 px-2.5 py-1 text-[11px] font-bold text-gold-200">
                <Flame size={12} aria-hidden="true" />
                Racha ×{streak}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {bestRecord ? (
              <span
                title="Tu mejor marca local en esta dificultad"
                className="hidden items-center gap-1 rounded-full border border-gold-500/25 bg-ink-900/75 px-2.5 py-1 text-[10px] font-semibold text-gold-200 md:inline-flex"
              >
                <Award size={12} aria-hidden="true" />
                Mejor: {formatTimer(bestRecord.elapsedMs)} · {bestRecord.moves} mov.
              </span>
            ) : null}

            <button
              type="button"
              onClick={() => setMuted((prev) => !prev)}
              aria-label={muted ? 'Activar sonidos' : 'Silenciar sonidos'}
              aria-pressed={muted}
              className="btn-secondary !min-h-[34px] !px-2.5 !py-1 !text-xs"
            >
              {muted ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
              <span className="hidden sm:inline">{muted ? 'Silencio' : 'Sonido'}</span>
            </button>

            {practiceMode && onPracticeReset ? (
              <button
                type="button"
                onClick={onPracticeReset}
                className="btn-secondary !min-h-[34px] !px-2.5 !py-1 !text-xs"
              >
                <RotateCcw size={13} aria-hidden="true" />
                Reiniciar
              </button>
            ) : null}
          </div>
        </div>

        {/* Selector rápido de dificultad (visible en práctica local) */}
        {practiceMode && onPracticeDifficultyChange ? (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            {Object.values(MEMORY_DIFFICULTIES).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onPracticeDifficultyChange(item.key)}
                aria-pressed={difficulty === item.key}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  difficulty === item.key
                    ? 'border-gold-300/70 bg-gold-500/20 text-gold-100'
                    : 'border-cream-50/10 bg-ink-950/60 text-cream-300 hover:border-gold-400/40'
                }`}
              >
                {item.label} ({item.cols}×{item.rows})
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Cuadrícula de cartas 3D dentro de la galería (scroll táctil fluido en iOS/Android sin recortar la fila superior) */}
      <div
        className="thin-scrollbar relative z-10 flex min-h-0 flex-1 items-start justify-center overflow-y-auto overscroll-y-contain touch-pan-y px-3 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-5"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div
          className={`relative my-auto w-full ${
            cols === 6 ? 'max-w-[780px]' : 'max-w-[540px]'
          }`}
        >
          {matchBurst ? (
            <FloatingCallout
              key={matchBurst.id}
              text={matchBurst.callout}
              xPct={50}
              yPct={14}
              highlight={matchBurst.highlight}
            />
          ) : null}

          <div
            role="grid"
            aria-label={`Tablero de memoria con ${deck.length} cartas`}
            className={`grid w-full gap-1.5 sm:gap-3 ${gridColsClass}`}
          >
            {deck.map((card, idx) => {
              const isMatched = matchedSet.has(card.pairId);
              const isFlipped = isMatched || flippedKeys.includes(card.cardKey);
              const isMismatch = mismatchKeys.includes(card.cardKey);
              const hasSparkle = Boolean(matchBurst?.keys?.includes(card.cardKey));

              return (
                <button
                  key={card.cardKey}
                  type="button"
                  disabled={locked || isMatched}
                  aria-pressed={isFlipped}
                  aria-label={
                    isFlipped
                      ? `Carta ${idx + 1}: ${card.relic.name}${isMatched ? ' (pareja encontrada)' : ''}`
                      : `Carta ${idx + 1} boca abajo. Pulsa Enter o Espacio para voltear.`
                  }
                  onClick={() => handleCardSelect(card)}
                  style={victoryWave ? { '--wave-delay': `${idx * 42}ms` } : undefined}
                  className={`memory-card relative aspect-[3/4] w-full cursor-pointer bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300 disabled:cursor-default ${
                    isFlipped ? 'is-flipped' : ''
                  } ${isMatched ? 'is-matched' : ''} ${isMismatch ? 'is-mismatch' : ''} ${
                    victoryWave ? 'is-victory-wave' : ''
                  }`}
                >
                  {hasSparkle ? <SparkleBurst key={matchBurst.id} xPct={50} yPct={50} compact /> : null}
                  <span className="memory-card-inner block">
                  {/* Dorso elegante de museo */}
                  <span className="memory-card-face memory-card-back flex flex-col items-center justify-center p-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-gold-400/45 bg-gold-500/10 text-gold-300/85 sm:h-10 sm:w-10">
                      <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                        <path d="M3 10L12 4L21 10H3Z" />
                        <line x1="6" y1="12" x2="6" y2="18" />
                        <line x1="12" y1="12" x2="12" y2="18" />
                        <line x1="18" y1="12" x2="18" y2="18" />
                        <line x1="4" y1="19.5" x2="20" y2="19.5" />
                      </svg>
                    </span>
                    <span className="mt-1.5 hidden text-[8px] font-bold uppercase tracking-[0.22em] text-gold-300/65 sm:block">
                      Museo
                    </span>
                  </span>

                  {/* Anverso: foto personalizada (3:4) o reliquia SVG del museo */}
                  <span className="memory-card-face memory-card-front flex flex-col items-center justify-center">
                    {card.relic.imageUrl ? (
                      <span className="relative block h-full w-full p-[4px]">
                        <img
                          src={assetUrl(card.relic.imageUrl)}
                          alt={card.relic.name}
                          draggable={false}
                          loading="eager"
                          decoding="async"
                          className="h-full w-full rounded-[8px] object-cover"
                        />
                        {card.relic.name ? (
                          <span className="pointer-events-none absolute inset-x-[4px] bottom-[4px] truncate rounded-b-[8px] bg-gradient-to-t from-black/85 via-black/45 to-transparent px-1.5 pb-1 pt-3 text-center font-display text-[10px] font-semibold leading-tight text-cream-50 sm:text-[11px]">
                            {card.relic.name}
                          </span>
                        ) : null}
                      </span>
                    ) : (
                      <span className="flex h-full w-full flex-col items-center justify-center gap-1 p-1.5 sm:gap-1.5 sm:p-2">
                        <span style={{ color: card.relic.accent }}>
                          <RelicIcon id={card.relic.id} className="h-8 w-8 sm:h-11 sm:w-11" />
                        </span>
                        <span className="max-w-full truncate font-display text-[11px] font-bold leading-tight text-[#2d1c13] sm:text-[13px]">
                          {card.relic.name}
                        </span>
                      </span>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
}
