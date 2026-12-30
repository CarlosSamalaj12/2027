import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Link2, LoaderCircle, Megaphone, MousePointerClick, Plus, Save, Trash2 } from 'lucide-react';
import { InlineNotice } from '../../../components/InlineNotice.jsx';
import { ImagePicker } from './ImagePicker.jsx';

function makeClientKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function linksFromConfig(promoLinks = []) {
  return promoLinks.map((link) => ({
    clientKey: link.id || makeClientKey(),
    id: link.id || undefined,
    label: link.label || '',
    description: link.description || '',
    url: link.url || '',
    clicks: link.clicks || 0,
  }));
}

function signatureOf(promoLinks = []) {
  return JSON.stringify(
    promoLinks.map(({ id, label, description, url }) => ({ id, label, description, url })),
  );
}

function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Bloque promocional del hotel: banner WebP, textos y enlaces externos rastreados.
 */
export function PromoPanel({ config, busy, onSave, onBannerSelect, onBannerRemove }) {
  const initialLinks = useMemo(() => linksFromConfig(config.promoLinks), [config.promoLinks]);
  const [promoTitle, setPromoTitle] = useState(config.promoTitle || '');
  const [promoText, setPromoText] = useState(config.promoText || '');
  const [links, setLinks] = useState(initialLinks);
  const [localError, setLocalError] = useState(null);

  const linksSignature = signatureOf(config.promoLinks);

  // Se sincroniza solo cuando cambian los textos o la estructura de enlaces.
  // Subir un banner o recibir clics no borra lo que el anfitrión está escribiendo.
  useEffect(() => {
    setPromoTitle(config.promoTitle || '');
    setPromoText(config.promoText || '');
    setLinks(linksFromConfig(config.promoLinks));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.promoTitle, config.promoText, linksSignature]);

  const isSaving = busy === 'config';
  const isUploading = busy === 'promoBanner';

  const updateLink = (clientKey, field, value) => {
    setLocalError(null);
    setLinks((previous) =>
      previous.map((link) => (link.clientKey === clientKey ? { ...link, [field]: value } : link)),
    );
  };

  const addLink = () => {
    if (links.length >= 8) return;
    setLocalError(null);
    setLinks((previous) => [
      ...previous,
      { clientKey: makeClientKey(), id: undefined, label: '', description: '', url: '', clicks: 0 },
    ]);
  };

  const removeLink = (clientKey) => {
    setLocalError(null);
    setLinks((previous) => previous.filter((link) => link.clientKey !== clientKey));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLocalError(null);

    const title = promoTitle.trim().replace(/\s+/g, ' ');
    const text = promoText.trim().replace(/\s+/g, ' ');
    if (title.length < 2 || title.length > 80) {
      setLocalError('El título promocional debe tener entre 2 y 80 caracteres.');
      return;
    }
    if (text.length > 400) {
      setLocalError('El texto promocional no puede superar 400 caracteres.');
      return;
    }
    if (links.length > 8) {
      setLocalError('Puedes configurar como máximo 8 enlaces.');
      return;
    }

    const payloadLinks = [];
    for (let index = 0; index < links.length; index += 1) {
      const link = links[index];
      const label = link.label.trim().replace(/\s+/g, ' ');
      const description = link.description.trim().replace(/\s+/g, ' ');
      const url = link.url.trim();
      if (label.length < 2 || label.length > 40) {
        setLocalError(`El título del enlace ${index + 1} debe tener entre 2 y 40 caracteres.`);
        return;
      }
      if (description.length > 100) {
        setLocalError(`La descripción del enlace ${index + 1} no puede superar 100 caracteres.`);
        return;
      }
      if (url.length > 500 || !isHttpUrl(url)) {
        setLocalError(`La URL del enlace ${index + 1} debe empezar por http:// o https:// y ser válida.`);
        return;
      }
      payloadLinks.push({
        ...(link.id ? { id: link.id } : {}),
        label,
        description,
        url,
      });
    }

    await onSave({ promoTitle: title, promoText: text, promoLinks: payloadLinks });
  };

  const clicksFor = (link) => {
    if (!link.id) return link.clicks || 0;
    const fresh = config.promoLinks.find((item) => item.id === link.id);
    return fresh ? fresh.clicks : link.clicks || 0;
  };

  return (
    <div className="space-y-5">
      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Publicidad del hotel</p>
            <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
              La invitación del premio
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-cream-300">
              Este bloque aparece automáticamente al ganar, en el cierre de los finalistas y en la pantalla del salón. Los enlaces se abren en una pestaña nueva con <code className="rounded bg-ink-950/60 px-1 py-0.5 text-gold-200">rel=&quot;noopener noreferrer&quot;</code> y cada clic queda registrado.
            </p>
          </div>
          <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-gold-500/30 bg-gold-500/10 text-gold-300 lg:flex">
            <Megaphone size={20} aria-hidden="true" />
          </span>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
          <ImagePicker
            label="Banner promocional (WebP)"
            hint="JPG, PNG, WebP o AVIF · máx. 8 MB. Se convierte a WebP con un máximo de 1080 px."
            imageUrl={config.promoBannerUrl}
            onSelect={onBannerSelect}
            onRemove={onBannerRemove}
            removeLabel="Quitar banner"
            busy={isUploading}
            disabled={isUploading}
            previewClassName="aspect-video w-full"
            alt="Banner promocional actual del hotel"
            selectLabel={config.promoBannerUrl ? 'Cambiar banner' : 'Subir banner'}
            stacked
          />

          <div className="space-y-3.5">
            <div>
              <label htmlFor="promo-title" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-cream-300">
                Título promocional
              </label>
              <input
                id="promo-title"
                type="text"
                value={promoTitle}
                maxLength={80}
                disabled={isSaving}
                onChange={(event) => {
                  setPromoTitle(event.target.value);
                  setLocalError(null);
                }}
                placeholder="Tu noche continúa en el Aurora"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="promo-text" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-cream-300">
                Texto promocional
              </label>
              <textarea
                id="promo-text"
                rows={4}
                value={promoText}
                maxLength={400}
                disabled={isSaving}
                onChange={(event) => {
                  setPromoText(event.target.value);
                  setLocalError(null);
                }}
                placeholder="Cuenta a los invitados qué beneficios tiene el hotel esta noche…"
                className="field resize-y"
              />
              <p className="mt-1 text-right text-[11px] text-cream-400">{promoText.length}/400</p>
            </div>
          </div>
        </div>
      </section>

      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Enlaces de redirección</p>
            <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
              Reservas, spa, restaurante…
            </h3>
            <p className="mt-2 text-sm text-cream-300">
              Hasta 8 enlaces. Cada uno se muestra como tarjeta con su título y descripción.
            </p>
          </div>
          <button
            type="button"
            onClick={addLink}
            disabled={links.length >= 8 || isSaving}
            className="btn-secondary !min-h-[40px] !px-3.5 !py-1.5 !text-xs"
          >
            <Plus size={15} aria-hidden="true" />
            Añadir enlace
          </button>
        </div>

        {links.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-gold-500/25 px-4 py-6 text-center">
            <Link2 size={22} className="mx-auto text-gold-400/70" aria-hidden="true" />
            <p className="mt-2 text-sm text-cream-300">
              Sin enlaces por ahora. El bloque promocional se mostrará solo con título, texto y banner.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {links.map((link, index) => {
              const clicks = clicksFor(link);
              return (
                <div key={link.clientKey} className="rounded-2xl border border-cream-50/8 bg-ink-950/35 p-3.5">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-400">
                      Enlace {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-2">
                      {clicks > 0 ? (
                        <span className="chip !normal-case !tracking-normal !border-success/25 !text-success">
                          <MousePointerClick size={12} aria-hidden="true" />
                          {clicks} {clicks === 1 ? 'clic' : 'clics'}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => removeLink(link.clientKey)}
                        disabled={isSaving}
                        aria-label={`Quitar enlace ${index + 1}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-danger/25 bg-danger/10 text-danger transition hover:border-danger/60 hover:bg-danger/20 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor={`link-label-${link.clientKey}`} className="mb-1 block text-[11px] font-semibold text-cream-400">
                        Título
                      </label>
                      <input
                        id={`link-label-${link.clientKey}`}
                        type="text"
                        value={link.label}
                        maxLength={40}
                        disabled={isSaving}
                        onChange={(event) => updateLink(link.clientKey, 'label', event.target.value)}
                        placeholder="Reserva tu escapada"
                        className="field !py-2.5 !text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor={`link-url-${link.clientKey}`} className="mb-1 block text-[11px] font-semibold text-cream-400">
                        URL externa
                      </label>
                      <div className="relative">
                        <ExternalLink
                          size={14}
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gold-500/70"
                          aria-hidden="true"
                        />
                        <input
                          id={`link-url-${link.clientKey}`}
                          type="url"
                          inputMode="url"
                          value={link.url}
                          maxLength={500}
                          disabled={isSaving}
                          onChange={(event) => updateLink(link.clientKey, 'url', event.target.value)}
                          placeholder="https://hotel.com/reservas"
                          className="field !py-2.5 !pl-9 !text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5">
                    <label htmlFor={`link-desc-${link.clientKey}`} className="mb-1 block text-[11px] font-semibold text-cream-400">
                      Descripción breve (opcional)
                    </label>
                    <input
                      id={`link-desc-${link.clientKey}`}
                      type="text"
                      value={link.description}
                      maxLength={100}
                      disabled={isSaving}
                      onChange={(event) => updateLink(link.clientKey, 'description', event.target.value)}
                      placeholder="Tarifa especial para invitados de esta noche."
                      className="field !py-2.5 !text-sm"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {localError ? (
          <InlineNotice type="error" className="mt-4">
            {localError}
          </InlineNotice>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-cream-50/8 pt-4">
          <button type="button" onClick={handleSubmit} disabled={isSaving} className="btn-primary !min-h-[44px] !px-4 !py-2 !text-sm">
            {isSaving ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
            {isSaving ? 'Guardando…' : 'Guardar textos y enlaces'}
          </button>
          <p className="text-[11px] leading-relaxed text-cream-400">
            Los cambios se aplican en vivo a la pantalla de premio y a la TV.
          </p>
        </div>
      </section>
    </div>
  );
}
