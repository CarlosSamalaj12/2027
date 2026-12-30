import { useEffect, useId } from 'react';
import { ArrowRight, Sparkles, Trophy } from 'lucide-react';
import { Modal } from '../../../components/Modal.jsx';
import { Confetti } from '../../../components/Confetti.jsx';
import { useReducedMotion } from '../../../hooks/useReducedMotion.js';

/**
 * Celebración breve del ganador (confeti + marco iluminado).
 * Luego avanza automáticamente a la promoción del hotel.
 */
export function WinnerCelebration({ open, displayName, targetPuzzles, onContinue }) {
  const titleId = useId();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    const delay = reducedMotion ? 1800 : 3800;
    const timer = window.setTimeout(() => {
      onContinue?.();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [open, onContinue, reducedMotion]);

  return (
    <Modal open={open} labelledBy={titleId} variant="celebration" closeOnBackdrop={false} className="bg-ink-950">
      <div className="museum-bg museum-grid relative flex h-full w-full items-center justify-center overflow-hidden px-5 py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-[70vmin] w-[70vmin] animate-glow-breathe rounded-full bg-gold-500/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(248,233,200,0.16),transparent_55%)]"
        />

        <div className="gold-frame relative z-20 w-full max-w-md animate-winner-pop rounded-[10px]">
          <div className="paper-grain relative overflow-hidden rounded-[7px] bg-ink-800/95 px-6 py-9 text-center sm:px-9 sm:py-11">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold-500/10 blur-2xl"
            />
            <div className="relative">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-gold-300/50 bg-gradient-to-br from-gold-200 to-gold-500 text-ink-900 shadow-[0_0_45px_-8px_rgba(226,192,125,0.8)]">
                <Trophy size={34} strokeWidth={1.8} aria-hidden="true" />
              </div>
              <p className="eyebrow mt-6">Obra maestra completada</p>
              <h2
                id={titleId}
                className="mt-2 font-display text-[2.6rem] font-semibold leading-[0.98] text-cream-50 sm:text-5xl"
              >
                ¡Felicitaciones,
                <br />
                <span className="text-gold-gradient italic">{displayName}</span>!
              </h2>
              <div className="mx-auto mt-5 h-px w-24 gold-line" aria-hidden="true" />
              <p className="mx-auto mt-4 max-w-xs text-sm leading-relaxed text-cream-200">
                {targetPuzzles === 1
                  ? 'Completaste el rompecabezas antes que nadie.'
                  : `Completaste los ${targetPuzzles} rompecabezas antes que nadie.`}{' '}
                Tu premio del hotel ya está listo.
              </p>
              <button type="button" onClick={onContinue} className="btn-primary mt-7 w-full">
                <Sparkles size={17} aria-hidden="true" />
                Descubrir mi premio
                <ArrowRight size={17} aria-hidden="true" />
              </button>
              <p className="mt-3 text-[11px] text-cream-400">
                Abriendo tu invitación especial…
              </p>
            </div>
          </div>
        </div>

        <Confetti active={open} duration={4600} className="z-30" />
      </div>
    </Modal>
  );
}
