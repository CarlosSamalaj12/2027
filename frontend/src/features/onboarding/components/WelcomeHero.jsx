import { BrandMark } from '../../../components/BrandMark.jsx';

function splitTitle(name) {
  const words = String(name || 'La Noche del Museo').trim().split(/\s+/);
  if (words.length === 1) return { lead: '', accent: words[0] };
  return {
    lead: words.slice(0, -1).join(' '),
    accent: words[words.length - 1],
  };
}

/**
 * Cabecera editorial de la invitación: logo WebP, título de evento y pasos del juego.
 */
export function WelcomeHero({ branding, ready, puzzlePreview, puzzleTitle }) {
  const eventName = branding?.eventName || 'La Noche del Museo';
  const eventSubtitle = branding?.eventSubtitle || 'Una velada de arte, ingenio y buena compañía';
  const { lead, accent } = splitTitle(eventName);

  return (
    <section className="relative text-center lg:text-left">
      <div className="pointer-events-none absolute -left-24 -top-24 hidden h-72 w-72 rounded-full bg-gold-500/10 blur-3xl lg:block" />

      <div className="relative flex flex-col items-center gap-4 lg:flex-row lg:items-center lg:gap-5">
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute inset-0 -m-3 animate-glow-breathe rounded-full bg-gold-500/20 blur-2xl"
          />
          <BrandMark logoUrl={branding?.logoUrl} name={eventName} size="xl" className="relative animate-soft-float" />
        </div>
        <div className="min-w-0">
          <p className="eyebrow">Invitación digital · Edición nocturna</p>
          <p className="mt-1.5 text-sm text-cream-300">{eventSubtitle}</p>
        </div>
      </div>

      <h1 className="relative mt-7 font-display text-[clamp(2.9rem,11vw,5.4rem)] font-semibold leading-[0.92] tracking-[-0.02em] text-cream-50">
        {lead ? <>{lead} </> : null}
        <span className="text-gold-gradient italic">{accent}</span>
      </h1>

      <p className="relative mx-auto mt-5 max-w-lg text-[15px] leading-relaxed text-cream-200/90 lg:mx-0">
        Las obras del hotel cobran vida esta noche. Desde tu teléfono, arma los rompecabezas más rápido que el resto de los invitados y llévate el premio especial de la casa.
      </p>

      {puzzlePreview ? (
        <div className="relative mx-auto mt-8 hidden w-full max-w-md lg:block">
          <div className="gold-frame rotate-[-1.4deg] transition-transform duration-500 hover:rotate-0">
            <div className="relative aspect-[16/9] overflow-hidden rounded-[5px] bg-ink-950">
              <img
                src={puzzlePreview}
                alt={`Obra en exhibición: ${puzzleTitle || 'rompecabezas del evento'}`}
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-transparent to-transparent" />
              <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-gold-300">En exhibición</p>
                  <p className="font-display text-2xl font-semibold text-cream-50">{puzzleTitle}</p>
                </div>
                <span className="rounded-full border border-gold-300/30 bg-ink-950/60 px-2.5 py-1 text-[10px] font-semibold text-gold-200">
                  WebP
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <ol className="relative mt-8 hidden grid-cols-3 gap-3 text-left lg:grid">
        {[
          ['01', 'Toma tu lugar', 'Solo tu nombre y apellido.'],
          ['02', 'Arma las obras', 'Encaja las piezas con el dedo.'],
          ['03', 'Gana el premio', 'El primero en terminar se lo lleva.'],
        ].map(([number, title, text]) => (
          <li key={number} className="rounded-2xl border border-cream-50/6 bg-ink-900/35 px-3.5 py-3">
            <span className="font-display text-xl italic text-gold-400">{number}</span>
            <p className="mt-0.5 text-xs font-bold text-cream-100">{title}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-cream-400">{text}</p>
          </li>
        ))}
      </ol>

      {!ready ? null : (
        <div className="relative mt-6 flex items-center justify-center gap-2 text-xs text-cream-300 lg:justify-start">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
          </span>
          Partida abierta · juega en tiempo real desde tu celular
        </div>
      )}
    </section>
  );
}
