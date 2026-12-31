import { ArrowLeft, LoaderCircle, Lock, Sparkles, UserPlus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * Pantalla elegante de museo mostrada cuando:
 * - mode === 'full': la sala alcanzó su cupo máximo de jugadores para esta ronda.
 * - mode === 'rejoin_prompt': el anfitrión reinició la ronda y los cupos se liberaron.
 * - mode === 'checking': reservando cupo atómico en el servidor.
 */
export function RoomSeatGate({
  mode = 'full',
  roomName = 'esta sala',
  hotelName = 'Hotel Jardines del Lago',
  seatsUsed = 0,
  maxPlayers = 0,
  spotAvailableNow = false,
  joining = false,
  onJoin,
}) {
  if (mode === 'checking') {
    return (
      <main className="museum-gallery-stage relative flex min-h-0 flex-1 flex-col items-center justify-center px-4 py-6">
        <div className="glass-panel flex flex-col items-center rounded-[26px] border-gold-400/30 px-8 py-8 text-center">
          <LoaderCircle size={30} className="animate-spin text-gold-300" aria-hidden="true" />
          <p className="mt-3 font-display text-2xl font-semibold text-cream-50">
            Verificando cupo en {roomName}…
          </p>
        </div>
      </main>
    );
  }

  const isRejoin = mode === 'rejoin_prompt';
  const safeMax = Math.max(0, Number(maxPlayers) || 0);
  const safeUsed = Math.max(0, Number(seatsUsed) || 0);
  const canTryNow = spotAvailableNow;

  return (
    <main
      className="museum-gallery-stage relative flex min-h-0 flex-1 flex-col items-center overflow-y-auto overscroll-y-contain touch-pan-y px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6"
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      <div className="gallery-rail" aria-hidden="true" />

      <section className="glass-panel relative z-10 my-auto w-full max-w-md rounded-[26px] border-gold-400/35 p-6 text-center sm:p-8 animate-card-enter">
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full border ${
            isRejoin || canTryNow
              ? 'border-gold-300/60 bg-gold-500/15 text-gold-200 shadow-[0_0_32px_rgba(235,208,146,0.3)]'
              : 'border-danger/50 bg-danger/15 text-danger shadow-[0_0_28px_rgba(244,142,142,0.22)]'
          }`}
        >
          {isRejoin ? (
            <Sparkles size={28} aria-hidden="true" />
          ) : canTryNow ? (
            <UserPlus size={28} aria-hidden="true" />
          ) : (
            <Lock size={28} aria-hidden="true" />
          )}
        </div>

        <p className="eyebrow mt-4">
          {isRejoin ? `Nueva ronda · ${hotelName}` : `Aforo completo · ${hotelName}`}
        </p>

        <h1 className="mt-1.5 font-display text-[2.2rem] font-semibold leading-[1] text-cream-50 sm:text-[2.5rem]">
          {isRejoin ? (
            <>
              Nueva ronda <span className="text-gold-gradient italic">abierta</span>
            </>
          ) : canTryNow ? (
            <>
              ¡Hay un lugar <span className="text-gold-gradient italic">disponible</span>!
            </>
          ) : (
            <>
              Sala <span className="text-gold-gradient italic">llena</span>
            </>
          )}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-cream-300">
          {isRejoin
            ? `El anfitrión reinició ${roomName} y liberó todos los lugares para que nuevos invitados puedan participar. Toca abajo para tomar tu cupo en esta ronda.`
            : canTryNow
              ? `Se acaba de abrir espacio en ${roomName}. Toca el botón para reservar tu lugar ahora mismo.`
              : `${roomName} alcanzó el máximo de jugadores permitidos para esta ronda. Puedes elegir otra sala con lugares libres o esperar aquí a que se libere un cupo.`}
        </p>

        {safeMax > 0 ? (
          <div
            className={`mt-5 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold tabular-nums ${
              canTryNow
                ? 'border-gold-300/50 bg-gold-500/15 text-gold-100'
                : 'border-danger/50 bg-danger/15 text-danger'
            }`}
          >
            <Users size={14} aria-hidden="true" />
            <span>
              Cupos ocupados: {safeUsed} / {safeMax}
            </span>
          </div>
        ) : null}

        <div className="mt-6 flex flex-col gap-2.5">
          {isRejoin || canTryNow ? (
            <button
              type="button"
              disabled={joining || !canTryNow}
              onClick={onJoin}
              className="btn-primary w-full !min-h-[48px] !text-sm"
            >
              {joining ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
                  Reservando lugar…
                </>
              ) : (
                <>
                  <UserPlus size={17} aria-hidden="true" />
                  {isRejoin ? 'Unirme a la nueva ronda' : 'Tomar mi lugar ahora'}
                </>
              )}
            </button>
          ) : null}

          <Link to="/" className="btn-secondary w-full !min-h-[46px] !text-sm">
            <ArrowLeft size={15} aria-hidden="true" />
            Volver al menú principal
          </Link>
        </div>
      </section>
    </main>
  );
}
