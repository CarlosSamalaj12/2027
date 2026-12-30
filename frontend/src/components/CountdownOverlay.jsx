import { Sparkles } from 'lucide-react';

/**
 * Superposición de cuenta regresiva gigante 5 -> 1 sincronizada para celulares y TV.
 */
export function CountdownOverlay({ open, secondsLeft, targetPuzzles = 0, variant = 'mobile' }) {
  if (!open || !secondsLeft) return null;

  const isTv = variant === 'tv';

  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed inset-0 z-[110] flex flex-col items-center justify-center bg-ink-950/90 px-6 text-center backdrop-blur-lg"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[65vmin] w-[65vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-400/15 blur-3xl"
      />

      <p className="eyebrow relative z-10 flex items-center gap-2">
        <Sparkles size={isTv ? 18 : 14} aria-hidden="true" />
        ¡Prepárate! La galería abre en
      </p>

      <div
        key={secondsLeft}
        className={`animate-countdown-pop relative z-10 mt-6 flex items-center justify-center rounded-full border-2 border-gold-300/80 bg-gradient-to-b from-gold-400/25 via-ink-800/80 to-ink-950/95 shadow-[0_0_90px_-8px_rgba(235,208,146,0.72)] ${
          isTv ? 'h-[34vmin] w-[34vmin]' : 'h-44 w-44 sm:h-52 sm:w-52'
        }`}
      >
        <span
          className={`font-display font-semibold leading-none text-gold-gradient tabular-nums ${
            isTv ? 'text-[22vmin]' : 'text-[7.5rem] sm:text-[9rem]'
          }`}
        >
          {secondsLeft}
        </span>
      </div>

      <p
        className={`relative z-10 mt-6 font-display italic text-cream-100 ${
          isTv ? 'text-[clamp(1.6rem,3vw,3.4rem)]' : 'text-2xl sm:text-3xl'
        }`}
      >
        {secondsLeft === 1 ? '¡Manos al cuadro!' : 'Alístate para armar las obras'}
      </p>

      {targetPuzzles > 0 ? (
        <p
          className={`relative z-10 mt-2 text-cream-300 ${
            isTv ? 'text-[clamp(0.9rem,1.3vw,1.5rem)]' : 'text-xs sm:text-sm'
          }`}
        >
          El primero en completar {targetPuzzles}{' '}
          {targetPuzzles === 1 ? 'rompecabezas' : 'rompecabezas'} gana la noche.
        </p>
      ) : null}
    </div>
  );
}
