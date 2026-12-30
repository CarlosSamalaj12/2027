import { ArrowUpRight, ExternalLink, Sparkles } from 'lucide-react';
import { assetUrl } from '../../../services/api.js';
import { buildPromoHref } from '../services/promo.service.js';

/**
 * Bloque promocional del hotel: banner WebP, texto y enlaces externos rastreados.
 * Todos los enlaces usan rel="noopener noreferrer" y pasan por /api/promo/click/:id.
 */
export function PromoContent({ promo, playerId = null, titleId, onExplore, exploreLabel = 'Volver al tablero' }) {
  const banner = promo?.bannerUrl ? assetUrl(promo.bannerUrl) : null;
  const links = Array.isArray(promo?.links) ? promo.links : [];
  const title = promo?.title || 'Una noche para recordar';
  const text =
    promo?.text ||
    'El hotel preparó experiencias especiales para acompañar esta velada. Acércate a recepción para conocerlas.';

  return (
    <div className="paper-grain relative">
      <div className={`relative w-full overflow-hidden bg-ink-950 ${banner ? '' : 'h-36 sm:h-48'}`}>
        {banner ? (
          <img
            src={banner}
            alt=""
            aria-hidden="true"
            className="block h-auto w-full object-contain"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_70%_30%,rgba(235,208,146,0.34),transparent_55%),linear-gradient(135deg,#0c1933,#1e3b73)]">
            <Sparkles size={38} className="text-gold-300/70" aria-hidden="true" />
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-ink-800 to-transparent" />
      </div>

      <div className="relative px-5 pb-6 pt-1 sm:px-8 sm:pb-8">
        <p className="eyebrow">Antes de irte</p>
        <h2
          id={titleId}
          className="mt-2 font-display text-[2.1rem] font-semibold leading-[1.05] text-cream-50 sm:text-[2.6rem]"
        >
          {title}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-cream-200/90">{text}</p>

        {links.length > 0 ? (
          <div className="mt-5 space-y-2.5">
            {links.map((link) => (
              <a
                key={link.id}
                href={buildPromoHref(link.id, playerId)}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3.5 rounded-2xl border border-gold-500/20 bg-ink-950/45 px-4 py-3.5 transition-colors hover:border-gold-400/55 hover:bg-ink-950/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold-500/30 bg-gold-500/10 text-gold-300">
                  <ExternalLink size={17} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-cream-50">{link.label}</span>
                  {link.description ? (
                    <span className="mt-0.5 block text-xs leading-relaxed text-cream-300">
                      {link.description}
                    </span>
                  ) : null}
                </span>
                <ArrowUpRight
                  size={19}
                  className="shrink-0 text-gold-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-2xl border border-dashed border-gold-500/25 px-4 py-4 text-center text-sm text-cream-300">
            El hotel compartirá sus beneficios especiales en un momento.
          </p>
        )}

        {onExplore ? (
          <button type="button" onClick={onExplore} className="btn-secondary mt-6 w-full">
            {exploreLabel}
          </button>
        ) : null}

        <p className="mt-4 text-center text-[11px] leading-relaxed text-cream-400">
          Beneficios sujetos a disponibilidad y condiciones del hotel. Muestra esta pantalla en recepción.
        </p>
      </div>
    </div>
  );
}
