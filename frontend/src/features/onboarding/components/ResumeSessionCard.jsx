import { ArrowRight, Crown, LogOut, Medal, Sparkles, Trophy } from 'lucide-react';
import { ProgressBar } from '../../../components/ProgressBar.jsx';
import { overallPercent } from '../../../utils/puzzle.js';

/**
 * Tarjeta para quien vuelve a abrir el enlace: retoma su avance guardado en el servidor.
 */
export function ResumeSessionCard({ session, onContinue, onLogout }) {
  const { player, progress, game, leaderboard } = session;
  const target = game.targetPuzzles || 0;
  const completed = Math.min(progress.puzzleIndex, target);
  const currentPuzzle = game.puzzles[progress.puzzleIndex] || null;
  const percent = overallPercent(
    progress.puzzleIndex,
    progress.placedPieces.length,
    currentPuzzle?.pieceCount || 0,
    target,
  );
  const isWinner = Boolean(game.winner && game.winner.playerId === player.id);
  const isFinished = target > 0 && progress.puzzleIndex >= target;
  const rank = leaderboard?.you?.rank;

  let buttonLabel = 'Continuar mi obra';
  if (isWinner) buttonLabel = 'Ver mi premio';
  else if (isFinished) buttonLabel = 'Ver mi resultado';

  return (
    <section className="glass-panel relative w-full overflow-hidden rounded-[28px] p-5 sm:p-7" aria-label="Tu sesión">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-gold-500/12 blur-3xl"
      />
      <div className="relative">
        <p className="eyebrow">Sesión recuperada</p>
        <h2 className="mt-1.5 font-display text-[2.1rem] font-semibold leading-[0.98] text-cream-50 sm:text-[2.5rem]">
          Hola de nuevo,
          <br />
          <span className="text-gold-gradient italic">{player.displayName}</span>
        </h2>

        {isWinner ? (
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-gold-400/35 bg-gold-500/12 px-4 py-3.5">
            <Trophy size={20} className="mt-0.5 shrink-0 text-gold-300" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-gold-100">¡Ya eres el ganador de la noche!</p>
              <p className="mt-0.5 text-xs leading-relaxed text-cream-200">
                Tu premio del hotel sigue disponible. Ábrelo de nuevo cuando quieras.
              </p>
            </div>
          </div>
        ) : isFinished ? (
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-cream-50/10 bg-ink-950/40 px-4 py-3.5">
            <Medal size={20} className="mt-0.5 shrink-0 text-gold-300" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-cream-100">Completaste tu recorrido</p>
              <p className="mt-0.5 text-xs leading-relaxed text-cream-300">
                {game.winner && game.winner.playerId !== player.id
                  ? `El premio principal fue para ${game.winner.displayName}. Aun así, el hotel tiene beneficios para ti.`
                  : 'La partida ya fue cerrada por el anfitrión.'}
              </p>
            </div>
          </div>
        ) : game.winner ? (
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-cream-50/10 bg-ink-950/40 px-4 py-3.5">
            <Crown size={20} className="mt-0.5 shrink-0 text-gold-300" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-cream-100">
                {game.winner.displayName} ya ganó la partida
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-cream-300">
                Puedes seguir armando tus obras por diversión y descubrir los beneficios del hotel al terminar.
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm leading-relaxed text-cream-300">
            {currentPuzzle
              ? `Tu siguiente obra es «${currentPuzzle.title}». Llevas ${completed} de ${target} rompecabezas completados.`
              : `Llevas ${completed} de ${target} rompecabezas completados.`}
          </p>
        )}

        <div className="mt-5 rounded-2xl border border-cream-50/8 bg-ink-950/40 px-4 py-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cream-400">Tu avance</p>
              <p className="mt-1 font-display text-3xl font-semibold leading-none text-cream-50">
                {completed}
                <span className="text-lg text-cream-400"> / {target}</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold tabular-nums text-gold-300">{percent}%</p>
              {rank ? (
                <p className="mt-0.5 text-[11px] text-cream-400">Puesto {rank} en la galería</p>
              ) : (
                <p className="mt-0.5 text-[11px] text-cream-400">Progreso total</p>
              )}
            </div>
          </div>
          <ProgressBar value={percent} className="mt-3 h-2" label="Tu progreso total" />
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button type="button" onClick={onContinue} className="btn-primary w-full !min-h-[52px]">
            {isWinner ? <Sparkles size={17} aria-hidden="true" /> : null}
            {buttonLabel}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={onLogout} className="btn-ghost w-full">
            <LogOut size={15} aria-hidden="true" />
            No soy {player.displayName}, usar otro nombre
          </button>
        </div>
      </div>
    </section>
  );
}
