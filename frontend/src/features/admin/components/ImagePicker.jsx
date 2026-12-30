import { useRef } from 'react';
import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react';
import { assetUrl } from '../../../services/api.js';
import { useFilePreview } from '../../../hooks/useFilePreview.js';
import { formatBytes } from '../../../utils/imageFile.js';

/**
 * Selector de imagen reutilizable. Muestra vista previa WebP actual o del archivo local
 * elegido, y delega la validación/upload al padre.
 */
export function ImagePicker({
  label,
  hint,
  imageUrl = null,
  previewFile = null,
  onSelect,
  onRemove = null,
  removeLabel = 'Quitar imagen',
  busy = false,
  disabled = false,
  previewClassName = 'aspect-video w-full max-w-xs',
  alt = 'Vista previa de la imagen',
  selectLabel,
  roundedClass = 'rounded-2xl',
  stacked = false,
}) {
  const inputRef = useRef(null);
  const localPreview = useFilePreview(previewFile);
  const src = localPreview || (imageUrl ? assetUrl(imageUrl) : null);
  const isDisabled = disabled || busy;

  return (
    <div>
      {label ? (
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-cream-300">{label}</p>
      ) : null}

      <div className={`flex gap-3 ${stacked ? 'flex-col' : 'flex-col sm:flex-row sm:items-start'}`}>
        <div
          className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-gold-500/25 bg-ink-950/55 ${roundedClass} ${previewClassName}`}
        >
          {src ? (
            <img src={src} alt={alt} className="h-full w-full object-contain" decoding="async" />
          ) : (
            <div className="flex flex-col items-center gap-2 px-3 text-center text-cream-400">
              <ImagePlus size={24} aria-hidden="true" />
              <span className="text-[10px] font-medium uppercase tracking-[0.14em]">Sin imagen</span>
            </div>
          )}
          {busy ? (
            <div className="absolute inset-0 flex items-center justify-center bg-ink-950/70 backdrop-blur-sm">
              <LoaderCircle size={24} className="animate-spin text-gold-300" aria-label="Procesando imagen" />
            </div>
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          {hint ? <p className="text-xs leading-relaxed text-cream-400">{hint}</p> : null}

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) onSelect?.(file);
            }}
          />

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isDisabled}
              className="btn-secondary !min-h-[40px] !px-3.5 !py-1.5 !text-xs"
            >
              {busy ? (
                <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus size={15} aria-hidden="true" />
              )}
              {busy ? 'Procesando…' : selectLabel || (src ? 'Cambiar imagen' : 'Elegir imagen')}
            </button>

            {onRemove && imageUrl && !previewFile ? (
              <button
                type="button"
                onClick={onRemove}
                disabled={isDisabled}
                className="btn-ghost !min-h-[40px] !text-xs !text-danger hover:!bg-danger/10"
              >
                <Trash2 size={14} aria-hidden="true" />
                {removeLabel}
              </button>
            ) : null}
          </div>

          {previewFile ? (
            <p className="mt-2 truncate text-[11px] text-gold-200">
              {previewFile.name} · {formatBytes(previewFile.size)} · se convertirá a WebP al guardar
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
