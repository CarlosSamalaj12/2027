import { Gift, Medal, Sparkles, Trophy, Users } from 'lucide-react';

/**
 * Estado final del recorrido. Sustituye al tablero cuando ya no hay piezas por colocar.
 */
export function FinishedPanel({
  isWinner,
  playerName,
  winnerName,
  targetPuzzles,
  onDiscover,
  onOpenLeaderboard,
}) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-4">
      <div className="glass-panel relative w-full max-w-md overflow-hidden rounded-[28px] px-5 py-7 text-center sm:px-8 animate-rise-in">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-40 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-500/20 blur-3xl"
        />
        <div className="relative">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full border ${
              isWinner
                ? 'border-gold-300/60 bg-gradient-to-br from-gold-200 to-gold-500 text-ink-900 shadow-[0_0_40px_-8px_rgba(226,192,125,0.8)]'
                : 'border-gold-500/30 bg-gold-500/10 text-gold-300'
            }`}
          >
            {isWinner ? (
              <Trophy size={28} aria-hidden="true" />
            ) : (
              <Medal size={28} aria-hidden="true" />
            )}
          </div>

          <p className="eyebrow mt-5">
            {isWinner ? 'Obra maestra completada' : 'Recorrido completado'}
          </p>
          <h1 className="mt-2 font-display text-[2.35rem] font-semibold leading-[1] text-cream-50">
            {isWinner ? (
              <>
                ¡{playerName}, eres
                <br />
                <span className="text-gold-gradient italic">el ganador!</span>
              </>
            ) : (
              <>
                ¡Gran trabajo,
                <br />
                <span className="text-gold-gradient italic">{playerName}!</span>
              </>
            )}
          </h1>

          <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-cream-200">
            {isWinner
              ? `Completaste ${targetPuzzles === 1 ? 'el rompecabezas' : `los ${targetPuzzles} rompecabezas`} antes que nadie. Tu premio del hotel sigue listo para ti.`
              : `Completaste ${targetPuzzles === 1 ? 'el rompecabezas' : `los ${targetPuzzles} rompecabezas`}. El premio principal de la noche fue para ${winnerName || 'otro invitado'}.`}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-cream-50/8 bg-ink-950/40 px-3 py-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-cream-400">Obras</p>
              <p className="mt-1 font-display text-2xl font-semibold text-cream-50">{targetPuzzles}/{targetPuzzles}</p>
            </div>
            <div className="rounded-2xl border border-cream-50/8 bg-ink-950/40 px-3 py-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-cream-400">Estado</p>
              <p className="mt-1.5 text-sm font-bold text-gold-300">{isWinner ? 'Ganador' : 'Finalista'}</p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button type="button" onClick={onDiscover} className="btn-primary w-full !min-h-[50px]">
              {isWinner ? <Sparkles size={17} aria-hidden="true" /> : <Gift size={17} aria-hidden="true" />}
              {isWinner ? 'Ver mi premio del hotel' : 'Descubrir beneficios del hotel'}
            </button>
            <button type="button" onClick={onOpenLeaderboard} className="btn-secondary w-full">
              <Users size={16} aria-hidden="true" />
              Ver ranking en vivo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
