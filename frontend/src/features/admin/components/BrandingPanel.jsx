import { useEffect, useState } from 'react';
import { LoaderCircle, Save, Sparkles } from 'lucide-react';
import { InlineNotice } from '../../../components/InlineNotice.jsx';
import { ImagePicker } from './ImagePicker.jsx';

/**
 * Identidad del evento: nombre, subtítulo y logo WebP (512 px, transparencia incluida).
 */
export function BrandingPanel({ config, busy, onSave, onLogoSelect, onLogoRemove }) {
  const [eventName, setEventName] = useState(config.eventName || '');
  const [eventSubtitle, setEventSubtitle] = useState(config.eventSubtitle || '');
  const [localError, setLocalError] = useState(null);

  // Solo se sincroniza si cambian los textos (no al subir el logo), para no perder ediciones.
  useEffect(() => {
    setEventName(config.eventName || '');
    setEventSubtitle(config.eventSubtitle || '');
  }, [config.eventName, config.eventSubtitle]);

  const isSaving = busy === 'config';
  const isUploading = busy === 'logo';
  const dirty = eventName.trim() !== (config.eventName || '') || eventSubtitle.trim() !== (config.eventSubtitle || '');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLocalError(null);
    const name = eventName.trim().replace(/\s+/g, ' ');
    const subtitle = eventSubtitle.trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 60) {
      setLocalError('El nombre del evento debe tener entre 2 y 60 caracteres.');
      return;
    }
    if (subtitle.length > 120) {
      setLocalError('El subtítulo no puede superar 120 caracteres.');
      return;
    }
    await onSave({ eventName: name, eventSubtitle: subtitle });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="mb-4">
          <p className="eyebrow">Identidad</p>
          <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
            Nombre del evento
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-cream-300">
            Aparece en la invitación, el tablero, la pantalla del salón y la promoción de premio.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div>
            <label htmlFor="event-name" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-cream-300">
              Nombre del evento
            </label>
            <input
              id="event-name"
              type="text"
              value={eventName}
              maxLength={60}
              disabled={isSaving}
              onChange={(event) => {
                setEventName(event.target.value);
                setLocalError(null);
              }}
              placeholder="La Noche del Museo"
              className="field"
            />
          </div>

          <div>
            <label htmlFor="event-subtitle" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-cream-300">
              Subtítulo o sede
            </label>
            <input
              id="event-subtitle"
              type="text"
              value={eventSubtitle}
              maxLength={120}
              disabled={isSaving}
              onChange={(event) => {
                setEventSubtitle(event.target.value);
                setLocalError(null);
              }}
              placeholder="Gran Hotel Aurora · Salón de las Columnas"
              className="field"
            />
            <p className="mt-1.5 text-[11px] text-cream-400">Opcional · máximo 120 caracteres.</p>
          </div>

          {localError ? <InlineNotice type="error">{localError}</InlineNotice> : null}

          <button type="submit" disabled={isSaving || !dirty} className="btn-primary !min-h-[44px] !px-4 !py-2 !text-sm">
            {isSaving ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
            {isSaving ? 'Guardando…' : dirty ? 'Guardar identidad' : 'Sin cambios'}
          </button>
        </form>
      </section>

      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="mb-4">
          <p className="eyebrow">Marca</p>
          <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
            Logo del hotel o evento
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-cream-300">
            Se muestra en la cabecera, la invitación y el tablero. Si no hay logo, se usa un monograma dorado.
          </p>
        </div>

        <ImagePicker
          label="Logo (se sube al seleccionarlo)"
          hint="JPG, PNG, WebP o AVIF · máx. 8 MB. Se redimensiona a 512 px y se exporta como WebP conservando la transparencia."
          imageUrl={config.logoUrl}
          onSelect={onLogoSelect}
          onRemove={onLogoRemove}
          removeLabel="Quitar logo"
          busy={isUploading}
          disabled={isUploading}
          previewClassName="aspect-square w-32"
          roundedClass="rounded-2xl"
          alt="Logo actual del evento"
          selectLabel={config.logoUrl ? 'Cambiar logo' : 'Subir logo'}
        />

        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-gold-500/15 bg-gold-500/5 px-3.5 py-3">
          <Sparkles size={15} className="mt-0.5 shrink-0 text-gold-400" aria-hidden="true" />
          <p className="text-[11px] leading-relaxed text-cream-300">
            El archivo original nunca se guarda. El logo anterior se elimina del almacenamiento cuando subes uno nuevo.
          </p>
        </div>
      </section>
    </div>
  );
}
