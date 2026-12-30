import { useState } from 'react';
import { LoaderCircle, Plus, Save, X } from 'lucide-react';
import { InlineNotice } from '../../../components/InlineNotice.jsx';
import { ImagePicker } from './ImagePicker.jsx';

const PRESETS = [
  { key: '4', cols: 2, rows: 2, label: '2 × 2', pieces: 4 },
  { key: '6', cols: 3, rows: 2, label: '3 × 2', pieces: 6 },
  { key: '9', cols: 3, rows: 3, label: '3 × 3', pieces: 9 },
  { key: '12', cols: 4, rows: 3, label: '4 × 3', pieces: 12 },
  { key: '16', cols: 4, rows: 4, label: '4 × 4', pieces: 16 },
  { key: '20', cols: 5, rows: 4, label: '5 × 4', pieces: 20 },
  { key: '25', cols: 5, rows: 5, label: '5 × 5', pieces: 25 },
  { key: '36', cols: 6, rows: 6, label: '6 × 6', pieces: 36 },
  { key: '64', cols: 8, rows: 8, label: '8 × 8', pieces: 64 },
  { key: '100', cols: 10, rows: 10, label: '10 × 10', pieces: 100 },
  { key: '144', cols: 12, rows: 12, label: '12 × 12', pieces: 144 },
];

function presetFromGrid(cols, rows) {
  const match = PRESETS.find((preset) => preset.cols === Number(cols) && preset.rows === Number(rows));
  return match ? match.key : 'custom';
}

/**
 * Formulario de obra: título, imagen (WebP obligatorio en salida) y grilla de piezas.
 * Se reutiliza para crear y editar.
 */
export function PuzzleForm({ mode = 'create', initialPuzzle = null, onSubmit, onCancel, busy = false, hasProgress = false }) {
  const initialCols = initialPuzzle?.cols || 3;
  const initialRows = initialPuzzle?.rows || 3;

  const [title, setTitle] = useState(initialPuzzle?.title || '');
  const [preset, setPreset] = useState(presetFromGrid(initialCols, initialRows));
  const [cols, setCols] = useState(initialCols);
  const [rows, setRows] = useState(initialRows);
  const [file, setFile] = useState(null);
  const [localError, setLocalError] = useState(null);

  const isEdit = mode === 'edit';
  const pieceCount = Number(cols) * Number(rows);

  const applyPreset = (key) => {
    setLocalError(null);
    setPreset(key);
    const found = PRESETS.find((item) => item.key === key);
    if (found) {
      setCols(found.cols);
      setRows(found.rows);
    }
  };

  const changeSide = (setter, value) => {
    const numeric = Math.max(2, Math.min(12, Number(value) || 2));
    setter(numeric);
    setLocalError(null);
  };

  const gridChanged =
    isEdit &&
    (Number(cols) !== Number(initialPuzzle.cols) || Number(rows) !== Number(initialPuzzle.rows));
  const willReset = isEdit && (gridChanged || Boolean(file));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLocalError(null);

    const cleanedTitle = title.trim().replace(/\s+/g, ' ');
    if (cleanedTitle.length < 2 || cleanedTitle.length > 60) {
      setLocalError('El título debe tener entre 2 y 60 caracteres.');
      return;
    }
    if (!Number.isInteger(Number(cols)) || !Number.isInteger(Number(rows)) || Number(cols) < 2 || Number(cols) > 12 || Number(rows) < 2 || Number(rows) > 12) {
      setLocalError('Usa entre 2 y 12 columnas y filas.');
      return;
    }
    if (!isEdit && !file) {
      setLocalError('Elige una imagen para la nueva obra.');
      return;
    }

    if (isEdit && willReset && hasProgress) {
      const ok = window.confirm(
        'Cambiar la cuadrícula o la imagen reinicia el avance y el ganador actual de la partida. ¿Quieres continuar?',
      );
      if (!ok) return;
    }

    const result = await onSubmit({
      title: cleanedTitle,
      cols: Number(cols),
      rows: Number(rows),
      file,
    });

    if (result && !isEdit) {
      setTitle('');
      setFile(null);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
        <ImagePicker
          label={isEdit ? 'Imagen (opcional)' : 'Imagen de la obra'}
          hint={
            isEdit
              ? 'Elige otra imagen solo si quieres reemplazar la actual. JPG, PNG, WebP o AVIF · máx. 8 MB → WebP máx. 1200 px.'
              : 'JPG, PNG, WebP o AVIF · máx. 8 MB. Se convierte automáticamente a WebP (máx. 1200 px).'
          }
          imageUrl={initialPuzzle?.imageUrl || null}
          previewFile={file}
          onSelect={(selected) => {
            setFile(selected);
            setLocalError(null);
          }}
          busy={busy}
          disabled={busy}
          previewClassName="aspect-[4/3] w-full"
          selectLabel={isEdit ? 'Elegir reemplazo' : 'Elegir imagen'}
          stacked
        />

        <div className="space-y-3.5">
          <div>
            <label htmlFor={`puzzle-title-${initialPuzzle?.id || 'new'}`} className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-cream-300">
              Título de la obra
            </label>
            <input
              id={`puzzle-title-${initialPuzzle?.id || 'new'}`}
              type="text"
              value={title}
              maxLength={60}
              disabled={busy}
              onChange={(event) => {
                setTitle(event.target.value);
                setLocalError(null);
              }}
              placeholder="Ej. La noche dorada"
              className="field"
            />
          </div>

          <fieldset>
            <legend className="mb-1.5 text-xs font-bold uppercase tracking-[0.14em] text-cream-300">
              Piezas por rompecabezas
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  disabled={busy}
                  aria-pressed={preset === item.key}
                  onClick={() => applyPreset(item.key)}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    preset === item.key
                      ? 'border-gold-400/70 bg-gold-500/15 text-cream-50'
                      : 'border-cream-50/10 bg-ink-950/40 text-cream-300 hover:border-gold-500/35'
                  }`}
                >
                  <span className="block text-xs font-bold">{item.label}</span>
                  <span className="block text-[10px] opacity-75">{item.pieces} piezas</span>
                </button>
              ))}
              <button
                type="button"
                disabled={busy}
                aria-pressed={preset === 'custom'}
                onClick={() => applyPreset('custom')}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  preset === 'custom'
                    ? 'border-gold-400/70 bg-gold-500/15 text-cream-50'
                    : 'border-cream-50/10 bg-ink-950/40 text-cream-300 hover:border-gold-500/35'
                }`}
              >
                <span className="block text-xs font-bold">Personalizada</span>
                <span className="block text-[10px] opacity-75">columnas × filas</span>
              </button>
            </div>

            {preset === 'custom' ? (
              <div className="mt-2.5 grid max-w-xs grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor={`puzzle-cols-${initialPuzzle?.id || 'new'}`} className="mb-1 block text-[11px] font-semibold text-cream-400">
                    Columnas (2–12)
                  </label>
                  <input
                    id={`puzzle-cols-${initialPuzzle?.id || 'new'}`}
                    type="number"
                    inputMode="numeric"
                    min={2}
                    max={12}
                    step={1}
                    value={cols}
                    disabled={busy}
                    onChange={(event) => changeSide(setCols, event.target.value)}
                    className="field !py-2.5"
                  />
                </div>
                <div>
                  <label htmlFor={`puzzle-rows-${initialPuzzle?.id || 'new'}`} className="mb-1 block text-[11px] font-semibold text-cream-400">
                    Filas (2–12)
                  </label>
                  <input
                    id={`puzzle-rows-${initialPuzzle?.id || 'new'}`}
                    type="number"
                    inputMode="numeric"
                    min={2}
                    max={12}
                    step={1}
                    value={rows}
                    disabled={busy}
                    onChange={(event) => changeSide(setRows, event.target.value)}
                    className="field !py-2.5"
                  />
                </div>
              </div>
            ) : null}

            <p className="mt-2 text-[11px] text-cream-400">
              Grilla seleccionada: <strong className="font-semibold text-gold-200">{cols} × {rows} · {pieceCount} piezas</strong>
            </p>
          </fieldset>
        </div>
      </div>

      {willReset && hasProgress ? (
        <InlineNotice type="info">
          Al guardar con otra imagen o cuadrícula se reinicia el avance y el ganador actual de la partida.
        </InlineNotice>
      ) : null}

      {localError ? <InlineNotice type="error">{localError}</InlineNotice> : null}

      <div className="flex flex-wrap items-center gap-2.5">
        <button type="submit" disabled={busy} className="btn-primary !min-h-[44px] !px-4 !py-2 !text-sm">
          {busy ? (
            <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          ) : isEdit ? (
            <Save size={16} aria-hidden="true" />
          ) : (
            <Plus size={16} aria-hidden="true" />
          )}
          {busy ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Añadir obra'}
        </button>
        {isEdit && onCancel ? (
          <button type="button" onClick={onCancel} disabled={busy} className="btn-ghost">
            <X size={15} aria-hidden="true" />
            Cancelar
          </button>
        ) : null}
      </div>
    </form>
  );
}
