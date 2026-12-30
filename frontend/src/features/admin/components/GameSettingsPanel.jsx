import { useEffect, useState } from 'react';
import { LoaderCircle, Save, Target } from 'lucide-react';
import { InlineNotice } from '../../../components/InlineNotice.jsx';

/**
 * Meta de la partida: cuántos rompecabezas debe completar cada invitado para ganar.
 */
export function GameSettingsPanel({ config, puzzles, stats, busy, onSaveTarget }) {
  const count = puzzles.length;
  const maxTarget = Math.min(count, 50);
  const serverTarget = Number(config.targetPuzzles || 0);
  const normalized = maxTarget > 0 ? Math.max(1, Math.min(serverTarget || 1, maxTarget)) : 0;

  const [target, setTarget] = useState(normalized);
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    setTarget(maxTarget > 0 ? Math.max(1, Math.min(Number(config.targetPuzzles || 1), maxTarget)) : 0);
    setLocalError(null);
  }, [config.targetPuzzles, maxTarget]);

  const isSaving = busy === 'target';
  const hasData = Boolean(stats?.progressPlayers > 0 || config.winner);
  const dirty = maxTarget > 0 && Number(target) !== serverTarget;

  const handleSave = async () => {
    setLocalError(null);
    const selected = Number(target);
    if (!Number.isInteger(selected) || selected < 1 || selected > maxTarget) {
      setLocalError('Selecciona una meta válida.');
      return;
    }
    if (selected === serverTarget) return;

    if (hasData) {
      const ok = window.confirm(
        'Cambiar la meta reinicia el avance y el ganador actual de la partida. ¿Quieres continuar?',
      );
      if (!ok) return;
    }
    await onSaveTarget(selected);
  };

  return (
    <section className="glass-panel rounded-[24px] p-4 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold-500/30 bg-gold-500/10 text-gold-300">
          <Target size={19} aria-hidden="true" />
        </span>
        <div>
          <p className="eyebrow">Reglas de la noche</p>
          <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
            Meta para ganar
          </h3>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-cream-300">
        Cada invitado avanza por las obras en orden. El primero en completar esta cantidad de rompecabezas se lleva el premio; el servidor decide el ganador de forma atómica.
      </p>

      {count === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-gold-500/25 px-4 py-4 text-center text-sm text-cream-300">
          Añade al menos una obra en la pestaña <strong className="font-semibold text-gold-200">Obras</strong> para definir la meta.
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-cream-50/8 bg-ink-950/40 p-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-gold-400/35 bg-gold-500/10 font-display text-4xl font-semibold text-gold-200">
              {target}
            </div>
            <div className="min-w-[190px] flex-1">
              <label htmlFor="target-puzzles" className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-cream-400">
                Rompecabezas necesarios para ganar
              </label>
              <select
                id="target-puzzles"
                value={target}
                disabled={isSaving}
                onChange={(event) => {
                  setTarget(Number(event.target.value));
                  setLocalError(null);
                }}
                className="field !py-2.5"
              >
                {Array.from({ length: maxTarget }, (_, index) => index + 1).map((value) => (
                  <option key={value} value={value}>
                    {value} {value === 1 ? 'rompecabezas' : 'rompecabezas'} · de {count} disponibles
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="mt-2.5 text-[11px] leading-relaxed text-cream-400">
            {count} {count === 1 ? 'obra disponible' : 'obras disponibles'} en la galería. Meta guardada actualmente: <strong className="font-semibold text-cream-200">{serverTarget}</strong>.
            {count > 50 ? ' El máximo permitido para la meta es 50.' : ''}
          </p>

          {hasData ? (
            <InlineNotice type="info" className="mt-3">
              Cambiar la meta reinicia el avance y el ganador actual. Los invitados conservan su nombre y pueden volver a jugar de inmediato.
            </InlineNotice>
          ) : null}

          {localError ? (
            <InlineNotice type="error" className="mt-3">
              {localError}
            </InlineNotice>
          ) : null}

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !dirty}
            className="btn-primary mt-4 !min-h-[44px] !px-4 !py-2 !text-sm"
          >
            {isSaving ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
            {isSaving ? 'Guardando…' : dirty ? 'Guardar meta' : 'Meta al día'}
          </button>
        </>
      )}
    </section>
  );
}
