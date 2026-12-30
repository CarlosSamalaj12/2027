import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, LoaderCircle, LockKeyhole, Tv } from 'lucide-react';
import { BrandMark } from '../../../components/BrandMark.jsx';
import { InlineNotice } from '../../../components/InlineNotice.jsx';

/**
 * Puerta de acceso del anfitrión. La clave se valida contra el backend y solo
 * se guarda en sessionStorage (se borra al cerrar la pestaña).
 */
export function AdminLogin({ onLogin, submitting, error }) {
  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [localError, setLocalError] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!key.trim()) {
      setLocalError('Ingresa el PIN de anfitrión.');
      return;
    }
    setLocalError(null);
    const ok = await onLogin(key);
    if (ok) setKey('');
  };

  const shownError = localError || error;

  return (
    <div className="museum-bg museum-grid relative flex min-h-[100dvh] flex-col overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[-20%] h-[60vmax] w-[60vmax] -translate-x-1/2 rounded-full bg-gold-500/10 blur-3xl"
      />
      <header className="relative z-10 flex items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark name="Museo" size="sm" />
          <span className="font-display text-lg font-semibold text-cream-50">La Noche del Museo</span>
        </Link>
        <Link to="/tv" className="btn-ghost">
          <Tv size={15} aria-hidden="true" />
          <span className="hidden sm:inline">Pantalla del salón</span>
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-8">
        <section className="glass-panel w-full max-w-md rounded-[28px] p-6 sm:p-8" aria-label="Acceso de anfitrión">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-gold-400/40 bg-gold-500/10 text-gold-300">
            <LockKeyhole size={26} aria-hidden="true" />
          </div>
          <p className="eyebrow mt-5 text-center">Acceso reservado</p>
          <h1 className="mt-2 text-center font-display text-[2.5rem] font-semibold leading-none text-cream-50">
            Panel del <span className="text-gold-gradient italic">anfitrión</span>
          </h1>
          <p className="mx-auto mt-3 max-w-xs text-center text-sm leading-relaxed text-cream-300">
            Desde aquí se preparan las obras, el logo, la publicidad del hotel y la meta para ganar.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-key" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-cream-300">
                PIN de anfitrión
              </label>
              <div className="relative">
                <KeyRound
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gold-500/80"
                  aria-hidden="true"
                />
                <input
                  id="admin-key"
                  type={showKey ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  value={key}
                  onChange={(event) => {
                    setKey(event.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder="Ingresa el PIN numérico"
                  disabled={submitting}
                  aria-invalid={Boolean(shownError)}
                  aria-describedby={shownError ? 'admin-key-error' : undefined}
                  className={`field !py-3 !pl-10 !pr-12 tracking-[0.22em] ${shownError ? '!border-danger/70' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setShowKey((value) => !value)}
                  aria-label={showKey ? 'Ocultar PIN' : 'Mostrar PIN'}
                  className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-cream-300 transition hover:bg-cream-50/10 hover:text-cream-50 focus-visible:outline-2 focus-visible:outline-gold-400"
                >
                  {showKey ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-cream-400">
                Ingresa el PIN configurado para el evento. No se guarda al cerrar la pestaña.
              </p>
            </div>

            {shownError ? (
              <InlineNotice type="error">
                <span id="admin-key-error">{shownError}</span>
              </InlineNotice>
            ) : null}

            <button type="submit" disabled={submitting} className="btn-primary w-full !min-h-[50px]">
              {submitting ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                  Validando acceso…
                </>
              ) : (
                'Entrar al panel'
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-cream-50/8 pt-4 text-center">
            <Link to="/" className="btn-ghost">
              Volver a la invitación
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
