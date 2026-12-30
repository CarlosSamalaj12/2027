import { useId } from 'react';
import { Trophy, Users } from 'lucide-react';
import { Modal } from '../../../components/Modal.jsx';
import { LeaderboardList } from './LeaderboardList.jsx';

/**
 * Hoja inferior con la tabla de progreso en vivo. Si el invitado está fuera del top,
 * se muestra su propia fila destacada.
 */
export function LeaderboardSheet({ open, onClose, snapshot, targetPuzzles, playerId }) {
  const titleId = useId();
  const top = snapshot?.top || [];
  const you = snapshot?.you || null;
  const youInTop = Boolean(you && top.some((entry) => entry.playerId === playerId));
  const totalPlayers = snapshot?.totalPlayers ?? 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      variant="sheet"
      showClose
      closeLabel="Cerrar ranking"
      className="border border-gold-500/25"
    >
      <div className="thin-scrollbar max-h-[88dvh] overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-7">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-cream-50/20 sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4 pr-10">
          <div>
            <p className="eyebrow">En directo</p>
            <h2 id={titleId} className="mt-1 font-display text-3xl font-semibold text-cream-50">
              Tabla de la galería
            </h2>
          </div>
          <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold-500/30 bg-gold-500/10 text-gold-300 sm:flex">
            <Trophy size={19} aria-hidden="true" />
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="chip">
            <Users size={12} aria-hidden="true" />
            {totalPlayers} {totalPlayers === 1 ? 'invitado' : 'invitados'}
          </span>
          {snapshot?.finishedCount > 0 ? (
            <span className="chip !border-success/30 !text-success">
              {snapshot.finishedCount} {snapshot.finishedCount === 1 ? 'finalista' : 'finalistas'}
            </span>
          ) : null}
          <span className="ml-auto text-[11px] text-cream-400">Se actualiza en vivo</span>
        </div>

        <div className="mt-5">
          <LeaderboardList
            entries={top}
            targetPuzzles={targetPuzzles}
            highlightPlayerId={playerId}
            emptyText="Todavía no hay invitados en la carrera. ¡Sé el primero!"
          />
        </div>

        {you && !youInTop ? (
          <div className="mt-5">
            <div className="mb-2 flex items-center gap-3">
              <span className="h-px flex-1 bg-cream-50/10" aria-hidden="true" />
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-400">Tu posición</span>
              <span className="h-px flex-1 bg-cream-50/10" aria-hidden="true" />
            </div>
            <LeaderboardList
              entries={[you]}
              targetPuzzles={targetPuzzles}
              highlightPlayerId={playerId}
            />
          </div>
        ) : null}

        <p className="mt-6 text-center text-[11px] leading-relaxed text-cream-400">
          Cada pieza cuenta. El primer invitado en completar la meta se lleva el premio del hotel.
        </p>
      </div>
    </Modal>
  );
}
