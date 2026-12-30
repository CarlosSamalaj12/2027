import { ArrowRight, LoaderCircle, PenLine, ShieldCheck, WifiOff } from 'lucide-react';
import { InlineNotice } from '../../../components/InlineNotice.jsx';
import { EmptyState } from '../../../components/EmptyState.jsx';
import { useOnboardingForm } from '../hooks/useOnboardingForm.js';

/**
 * Tarjeta de ingreso. Si la partida no está lista, muestra un estado vacío claro.
 */
export function OnboardingForm({
  game,
  onGameRefresh,
  targetGame = 'puzzle',
  targetRoute = '/play',
  targetLabel = 'Rompecabezas',
  targetBlocked = false,
  targetCapacity = null,
}) {
  const form = useOnboardingForm({ redirectTo: targetRoute });

  const isReady = targetGame === 'memory' || targetGame === 'wordsearch' ? true : Boolean(game?.isReady);

  return (
    <section className="gala-pass-card relative w-full overflow-hidden rounded-[26px] p-6 sm:p-7" aria-label="Pase de invitado de gala">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-gold-400/12 blur-3xl"
      />
      <div className="relative">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Pase de Invitado · Noche de Gala</p>
            <h2 className="mt-1.5 font-display text-[2.05rem] font-semibold leading-none text-cream-50 sm:text-[2.35rem]">
              Toma tu lugar
            </h2>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold-300/50 bg-gold-500/15 text-gold-200 shadow-[0_0_20px_-6px_rgba(240,216,158,0.5)]">
            <PenLine size={19} aria-hidden="true" />
          </span>
        </div>

        {!isReady ? (
          <div className="mt-6">
            <EmptyState
              icon={WifiOff}
              title="El museo aún se está preparando"
              description="El anfitrión todavía no ha colgado las obras de esta noche. Vuelve a intentarlo en unos instantes."
              action={
                <button type="button" onClick={onGameRefresh} className="btn-secondary">
                  Actualizar invitación
                </button>
              }
            />
            <p className="mt-4 text-center text-xs text-cream-400">
              ¿Eres el anfitrión? Entra al <a className="text-gold-300 underline decoration-gold-500/40 underline-offset-2" href="/admin">panel de administración</a>.
            </p>
          </div>
        ) : (
          <>
            {game?.winner ? (
              <InlineNotice type="info" className="mt-5">
                <strong className="font-semibold text-gold-200">{game.winner.displayName}</strong> ya se llevó el premio principal, pero la galería sigue abierta: puedes entrar y jugar por diversión.
              </InlineNotice>
            ) : null}

            <p className="mt-3 text-sm leading-relaxed text-cream-300">
              Escribe tu nombre y apellido. No necesitas crear contraseña ni descargar nada.
            </p>

            <form onSubmit={form.onSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label htmlFor="nombre" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-cream-300">
                  Nombre
                </label>
                <input
                  id="nombre"
                  name="given-name"
                  type="text"
                  inputMode="text"
                  autoComplete="given-name"
                  autoCapitalize="words"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={40}
                  placeholder="Ana"
                  value={form.values.nombre}
                  disabled={form.submitting}
                  onChange={(event) => form.setNombre(event.target.value)}
                  onBlur={form.blurNombre}
                  aria-invalid={Boolean(form.errors.nombre)}
                  aria-describedby={form.errors.nombre ? 'nombre-error' : undefined}
                  className={`field ${form.errors.nombre ? '!border-danger/70' : ''}`}
                />
                {form.errors.nombre ? (
                  <p id="nombre-error" className="mt-1.5 text-xs text-danger">{form.errors.nombre}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="apellido" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-cream-300">
                  Apellido
                </label>
                <input
                  id="apellido"
                  name="family-name"
                  type="text"
                  inputMode="text"
                  autoComplete="family-name"
                  autoCapitalize="words"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={40}
                  placeholder="García"
                  value={form.values.apellido}
                  disabled={form.submitting}
                  onChange={(event) => form.setApellido(event.target.value)}
                  onBlur={form.blurApellido}
                  aria-invalid={Boolean(form.errors.apellido)}
                  aria-describedby={form.errors.apellido ? 'apellido-error' : undefined}
                  className={`field ${form.errors.apellido ? '!border-danger/70' : ''}`}
                />
                {form.errors.apellido ? (
                  <p id="apellido-error" className="mt-1.5 text-xs text-danger">{form.errors.apellido}</p>
                ) : null}
              </div>

              {form.formError ? (
                <InlineNotice type="error">
                  {form.formError}
                  {onGameRefresh ? (
                    <button type="button" onClick={onGameRefresh} className="ml-2 underline underline-offset-2">
                      Actualizar invitación
                    </button>
                  ) : null}
                </InlineNotice>
              ) : null}

              {targetBlocked ? (
                <InlineNotice type="error">
                  Todas las salas están en su cupo máximo ({targetCapacity?.seatsUsed}/{targetCapacity?.maxPlayers}). Espera unos instantes o a que inicie la próxima ronda.
                </InlineNotice>
              ) : null}

              <div className="gala-ticket-divider my-1" aria-hidden="true" />

              <button type="submit" disabled={form.submitting || targetBlocked} className="btn-primary w-full !min-h-[52px]">
                {form.submitting ? (
                  <>
                    <LoaderCircle size={19} className="animate-spin" aria-hidden="true" />
                    Reservando tu lugar…
                  </>
                ) : targetBlocked ? (
                  <>Sala llena ({targetCapacity?.seatsUsed}/{targetCapacity?.maxPlayers})</>
                ) : (
                  <>
                    Entrar a {targetLabel}
                    <ArrowRight size={18} aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-cream-50/6 bg-ink-950/35 px-3.5 py-3">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
              <p className="text-[11px] leading-relaxed text-cream-400">
                Tu avance se guarda en el servidor. Si se bloquea tu teléfono o recargas la página, vuelves justo donde ibas con tu nombre.
              </p>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
