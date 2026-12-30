import { Crown } from 'lucide-react';
import { ProgressBar } from '../../../components/ProgressBar.jsx';

const SIZES = {
  compact: {
    list: 'space-y-1.5',
    row: 'gap-2.5 rounded-xl px-2.5 py-2',
    rank: 'h-7 w-7 text-[11px]',
    name: 'text-[13px]',
    score: 'text-[11px]',
    bar: 'mt-1.5 h-1',
    crown: 13,
  },
  tv: {
    list: 'space-y-[0.7vh]',
    row: 'gap-[clamp(0.6rem,1vw,1.2rem)] rounded-[clamp(0.6rem,0.9vw,1.1rem)] px-[clamp(0.65rem,1.1vw,1.6rem)] py-[clamp(0.5rem,0.95vh,1rem)]',
    rank: 'h-[clamp(1.7rem,2.7vw,3.2rem)] w-[clamp(1.7rem,2.7vw,3.2rem)] text-[clamp(0.72rem,1.15vw,1.35rem)]',
    name: 'text-[clamp(0.95rem,1.65vw,2.25rem)]',
    score: 'text-[clamp(0.68rem,1.02vw,1.3rem)]',
    bar: 'mt-[clamp(0.3rem,0.55vh,0.6rem)] h-[clamp(3px,0.42vw,8px)]',
    crown: 'clamp(13px,1.35vw,28px)',
  },
};

/**
 * Tabla de progreso reutilizable: invitado, admin y pantalla TV.
 * Formato de cada fila: "Ana G. — 1/3 · 60%".
 */
export function LeaderboardList({
  entries = [],
  targetPuzzles = 0,
  highlightPlayerId = null,
  size = 'compact',
  emptyText = 'Aún no hay invitados en la carrera.',
  className = '',
}) {
  const styles = SIZES[size] || SIZES.compact;

  if (!entries.length) {
    return (
      <p className={`rounded-2xl border border-dashed border-gold-500/20 px-4 py-6 text-center text-sm text-cream-400 ${className}`}>
        {emptyText}
      </p>
    );
  }

  return (
    <ol className={`${styles.list} ${className}`}>
      {entries.map((entry) => {
        const isSelf = highlightPlayerId && entry.playerId === highlightPlayerId;
        const isPodium = entry.rank <= 3;
        return (
          <li
            key={entry.playerId}
            className={`flex items-center border transition-colors ${styles.row} ${
              isSelf
                ? 'border-gold-400/45 bg-gold-400/12'
                : entry.isWinner
                  ? 'border-gold-400/35 bg-gold-400/8'
                  : 'border-cream-50/5 bg-ink-950/35'
            }`}
          >
            <div
              className={`flex shrink-0 items-center justify-center rounded-full font-bold tabular-nums ${styles.rank} ${
                entry.isWinner
                  ? 'bg-gradient-to-br from-gold-200 to-gold-500 text-ink-900 shadow-[0_0_18px_-4px_rgba(226,192,125,0.65)]'
                  : isPodium
                    ? 'border border-gold-400/40 bg-gold-500/15 text-gold-200'
                    : 'border border-cream-50/10 bg-ink-900/70 text-cream-300'
              }`}
              aria-label={`Puesto ${entry.rank}`}
            >
              {entry.isWinner ? (
                <Crown size={styles.crown} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                entry.rank
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className={`flex min-w-0 items-center gap-1.5 font-semibold text-cream-50 ${styles.name}`}>
                  {typeof entry.online === 'boolean' ? (
                    <span
                      title={entry.online ? 'Conectado en vivo' : 'Desconectado'}
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        entry.online ? 'bg-success shadow-[0_0_8px_rgba(158,212,168,0.75)]' : 'bg-cream-400/35'
                      }`}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="truncate">
                    {entry.displayName}
                    {isSelf ? <span className="ml-1.5 font-normal text-gold-300">(tú)</span> : null}
                  </span>
                </p>
                <p className={`shrink-0 font-semibold tabular-nums text-cream-200 ${styles.score}`}>
                  {entry.completedPuzzles}/{targetPuzzles} · {entry.percent}%
                </p>
              </div>
              <ProgressBar
                value={entry.percent}
                className={styles.bar}
                label={`Progreso de ${entry.displayName}`}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
