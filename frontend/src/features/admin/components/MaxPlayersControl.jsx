import { useEffect, useState } from 'react';
import { Check, Users } from 'lucide-react';

const PRESETS = [
  { label: 'Sin límite', value: 0 },
  { label: '10', value: 10 },
  { label: '20', value: 20 },
  { label: '30', value: 30 },
];

/**
 * Control reutilizable de cupo máximo por ronda (0 = sin límite, 1..200).
 * Se aplica en vivo sin reiniciar ni expulsar a quienes ya están en la sala.
 */
export function MaxPlayersControl({
  maxPlayers = 0,
  seatsUsed = 0,
  busy = false,
  onSave,
}) {
  const safeMax = Math.max(0, Number(maxPlayers) || 0);
  const safeUsed = Math.max(0, Number(seatsUsed) || 0);
  const isFull = safeMax > 0 && safeUsed >= safeMax;

  const [draft, setDraft] = useState(String(safeMax));

  useEffect(() => {
    setDraft(String(safeMax));
  }, [safeMax]);

  const parsedDraft = draft.trim() === '' ? 0 : Number(draft);
  const isValid = Number.isInteger(parsedDraft) && parsedDraft >= 0 && parsedDraft <= 200;
  const hasChanged = isValid && parsedDraft !== safeMax;

  const handleApply = (value) => {
    if (busy) return;
    onSave?.(value);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!isValid || !hasChanged || busy) return;
    handleApply(parsedDraft);
  };

  return (
    <div className="mt-4 rounded-2xl border border-gold-400/25 bg-ink-950/50 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users size={14} className="text-gold-300" aria-hidden="true" />
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold-300">
            Cupo máximo por ronda
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
            isFull
              ? 'border-danger/60 bg-danger/15 text-danger'
              : safeMax > 0
                ? 'border-gold-300/45 bg-gold-500/15 text-gold-100'
                : 'border-cream-50/15 bg-ink-900/70 text-cream-300'
          }`}
        >
          {safeMax > 0
            ? `${safeUsed} / ${safeMax} lugares${isFull ? ' · Sala llena' : ''}`
            : `Sin límite (${safeUsed} en ronda)`}
        </span>
      </div>

      <p className="mt-1 text-[11px] leading-relaxed text-cream-400">
        Al llegar al máximo no podrá entrar nadie más. Puedes ajustarlo en vivo sin cortar la partida; al reiniciar se liberan todos los lugares.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {PRESETS.map((preset) => {
          const active = safeMax === preset.value;
          return (
            <button
              key={preset.value}
              type="button"
              disabled={busy}
              aria-pressed={active}
              onClick={() => {
                if (!active) handleApply(preset.value);
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                active
                  ? 'border-gold-300/80 bg-gold-500/20 text-gold-100'
                  : 'border-cream-50/10 bg-ink-900/70 text-cream-300 hover:border-gold-400/45 hover:text-cream-50'
              }`}
            >
              {preset.label}
            </button>
          );
        })}

        <form onSubmit={handleSubmit} className="ml-auto flex items-center gap-1.5">
          <label htmlFor={`max-players-${safeMax}`} className="sr-only">
            Cupo personalizado (0 a 200)
          </label>
          <input
            id={`max-players-${safeMax}`}
            type="number"
            min={0}
            max={200}
            step={1}
            inputMode="numeric"
            value={draft}
            disabled={busy}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="0"
            className="field !min-h-[34px] !w-20 !px-2.5 !py-1 text-center text-xs font-bold tabular-nums"
          />
          <button
            type="submit"
            disabled={busy || !hasChanged}
            className="btn-secondary !min-h-[34px] !gap-1 !px-3 !py-1 !text-xs"
          >
            <Check size={13} aria-hidden="true" />
            Aplicar
          </button>
        </form>
      </div>
    </div>
  );
}
