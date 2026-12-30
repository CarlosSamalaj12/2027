import { Crown, Sparkles, Trophy } from 'lucide-react';
import { Modal } from '../../../components/Modal.jsx';

/**
 * Modal que aparece para los demás jugadores apenas alguien completa la meta y gana.
 * Bloquea la partida hasta que el anfitrión reinicie desde /admin.
 */
export function GameWinnerLockedModal({
  open,
  winnerName,
  targetPuzzles,
  subtitle = null,
  onOpenLeaderboard,
  onOpenPromo,
}) {
  const achievementCopy =
    subtitle ||
    `Completó ${targetPuzzles === 1 ? 'el rompecabezas' : `los ${targetPuzzles} rompecabezas`} primero.`;

  return (
    <Modal
      open={open}
      onClose={undefined}
      closeOnBackdrop={false}
      showClose={false}
      labelledBy="game-winner-locked-title"
      className="glass-panel max-w-md rounded-[28px] p-6 text-center sm:p-7"
    >
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-gold-300/60 bg-gold-500/15 shadow-[0_0_32px_rgba(226,192,125,0.28)]">
        <Crown size={30} className="text-gold-200" aria-hidden="true" />
      </div>

      <p className="eyebrow mt-4">Partida finalizada</p>
      <h2
        id="game-winner-locked-title"
        className="mt-1 font-display text-[2.2rem] font-semibold leading-none text-cream-50"
      >
        ¡Ya hay <span className="text-gold-gradient italic">ganador</span>!
      </h2>

      <div className="mt-4 rounded-2xl border border-gold-400/35 bg-gold-500/10 px-4 py-3.5">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-300">
          Ganador de la noche
        </p>
        <p className="mt-1 font-display text-3xl font-semibold leading-tight text-cream-50">
          {winnerName}
        </p>
        <p className="mt-1 text-xs text-cream-300">{achievementCopy}</p>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-cream-300">
        El tablero está bloqueado hasta que el anfitrión inicie la siguiente ronda.
      </p>

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={onOpenLeaderboard}
          className="btn-primary flex-1 !min-h-[46px] !text-sm"
        >
          <Trophy size={16} aria-hidden="true" />
          Ver ranking
        </button>
        <button
          type="button"
          onClick={onOpenPromo}
          className="btn-secondary flex-1 !min-h-[46px] !text-sm"
        >
          <Sparkles size={16} aria-hidden="true" />
          Beneficios
        </button>
      </div>
    </Modal>
  );
}
