import { Clock, Sparkles, Users } from 'lucide-react';

/**
 * Sala de espera elegante de museo para invitados en /play mientras el anfitrión
 * prepara la ronda y pulsa "Iniciar partida (5s)".
 */
export function WaitingLobby({
  playerName,
  hotelName = 'Hotel Jardines del Lago',
  targetPuzzles = 0,
  onlinePlayers = [],
  onlineCount = 0,
  maxPlayers = 0,
  seatsUsed = 0,
  selfPlayerId = null,
}) {
  const count = Math.max(onlineCount, onlinePlayers.length, 1);
  const safeMax = Math.max(0, Number(maxPlayers) || 0);
  const safeUsed = Math.max(0, Number(seatsUsed) || 0);

  return (
    <main
      className="museum-gallery-stage relative flex min-h-0 flex-1 flex-col items-center overflow-y-auto overscroll-y-contain touch-pan-y px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6"
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      <div className="gallery-rail" aria-hidden="true" />

      <section className="glass-panel relative z-10 my-auto w-full max-w-md rounded-[26px] border-gold-400/30 p-6 text-center sm:p-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-gold-400/45 bg-gold-500/12 text-gold-200 shadow-[0_0_32px_rgba(226,190,118,0.22)]">
          <Clock size={28} className="animate-pulse" aria-hidden="true" />
        </div>

        <p className="eyebrow mt-4">Sala de espera · {hotelName}</p>
        <h1 className="mt-1.5 font-display text-[2.1rem] font-semibold leading-[1.02] text-cream-50 sm:text-[2.4rem]">
          ¡Listo, <span className="text-gold-gradient italic">{playerName}</span>!
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-cream-300">
          Ya estás en la galería. En cuanto el anfitrión inicie la partida aparecerá una cuenta regresiva de{' '}
          <strong className="font-semibold text-gold-200">5 segundos</strong> y se abrirá el primer cuadro.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-ink-950/60 px-4 py-2 text-xs font-semibold text-gold-200">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
            </span>
            <Users size={14} aria-hidden="true" />
            <span>
              {count} {count === 1 ? 'invitado conectado' : 'invitados conectados'} en sala
            </span>
          </div>

          {safeMax > 0 ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-gold-300/45 bg-gold-500/15 px-3.5 py-2 text-xs font-bold text-gold-100 tabular-nums">
              Cupo: {Math.max(safeUsed, 1)} / {safeMax}
            </div>
          ) : null}
        </div>

        {onlinePlayers.length > 0 ? (
          <div className="mt-4 rounded-2xl border border-cream-50/8 bg-ink-950/45 p-3">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-cream-400">
              Presentes en esta ronda
            </p>
            <div className="thin-scrollbar flex max-h-32 flex-wrap justify-center gap-1.5 overflow-y-auto">
              {onlinePlayers.map((entry) => {
                const isSelf = selfPlayerId && entry.playerId === selfPlayerId;
                return (
                  <span
                    key={entry.playerId}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                      isSelf
                        ? 'border-gold-300/60 bg-gold-500/20 text-gold-100'
                        : 'border-cream-50/10 bg-ink-900/70 text-cream-200'
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                    {entry.displayName}
                    {isSelf ? ' (tú)' : ''}
                  </span>
                );
              })}
            </div>
          </div>
        ) : null}

        {targetPuzzles > 0 ? (
          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-cream-400">
            <Sparkles size={13} className="text-gold-400" aria-hidden="true" />
            El primero en completar {targetPuzzles}{' '}
            {targetPuzzles === 1 ? 'rompecabezas' : 'rompecabezas'} gana.
          </p>
        ) : null}
      </section>
    </main>
  );
}
