import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Brain,
  Grid2x2,
  Lock,
  LogOut,
  Puzzle,
  ShieldCheck,
  Tv,
  UserCheck,
  Users,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark.jsx';
import { LoadingScreen } from '../components/LoadingScreen.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { InlineNotice } from '../components/InlineNotice.jsx';
import { GalleryLayout } from '../layouts/GalleryLayout.jsx';
import { usePlayer } from '../store/PlayerContext.jsx';
import { usePublicGame } from '../features/onboarding/hooks/usePublicGame.js';
import { OnboardingForm } from '../features/onboarding/components/OnboardingForm.jsx';
import { request } from '../services/api.js';

function statusBadge(roundStatus, hasWinner) {
  if (hasWinner) return { label: 'Ganador definido', live: false, tone: 'border-gold-300/50 bg-gold-500/20 text-gold-100' };
  if (roundStatus === 'playing') return { label: 'En curso', live: true, tone: 'border-success/50 bg-success/15 text-success' };
  if (roundStatus === 'countdown') return { label: 'Iniciando…', live: true, tone: 'border-gold-300/60 bg-gold-500/25 text-gold-100' };
  return { label: 'Sala de espera', live: false, tone: 'border-gold-400/30 bg-ink-950/75 text-gold-200' };
}

/**
 * Filigrana dorada de esquina tipo marco de exhibición de gala.
 */
function GalaCorner({ className = '', flip = '' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`pointer-events-none absolute h-4 w-4 text-gold-300/75 ${className}`}
      style={flip ? { transform: flip } : undefined}
      aria-hidden="true"
    >
      <path
        d="M2 18V5C2 3.3 3.3 2 5 2H18M2 10H6.5C8.4 10 10 8.4 10 6.5V2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="4.8" cy="4.8" r="1.3" fill="currentColor" />
    </svg>
  );
}

/**
 * Emblema arquitectónico clásico de museo con laureles dorados para el encabezado de gala.
 */
function GalaMuseumCrest() {
  return (
    <div className="mx-auto flex items-center justify-center gap-3 text-gold-300" aria-hidden="true">
      <svg viewBox="0 0 64 16" className="h-3.5 w-14 opacity-75">
        <path
          d="M2 8H48M36 4C41 4 45 6 48 8C45 10 41 12 36 12M54 8L58 5L62 8L58 11Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="gala-crest-glow flex h-12 w-12 items-center justify-center rounded-full border border-gold-300/55 bg-gradient-to-b from-gold-400/20 to-ink-950/80">
        <svg viewBox="0 0 36 28" className="h-6 w-7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M3 10L18 3L33 10H3Z" fill="currentColor" fillOpacity="0.18" />
          <line x1="5" y1="12.5" x2="31" y2="12.5" />
          <line x1="8.5" y1="12.5" x2="8.5" y2="22" strokeWidth="1.9" />
          <line x1="14.8" y1="12.5" x2="14.8" y2="22" strokeWidth="1.9" />
          <line x1="21.2" y1="12.5" x2="21.2" y2="22" strokeWidth="1.9" />
          <line x1="27.5" y1="12.5" x2="27.5" y2="22" strokeWidth="1.9" />
          <line x1="4" y1="22.5" x2="32" y2="22.5" />
          <line x1="2" y1="25.5" x2="34" y2="25.5" strokeWidth="1.8" />
        </svg>
      </div>
      <svg viewBox="0 0 64 16" className="h-3.5 w-14 opacity-75" style={{ transform: 'scaleX(-1)' }}>
        <path
          d="M2 8H48M36 4C41 4 45 6 48 8C45 10 41 12 36 12M54 8L58 5L62 8L58 11Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/**
 * Columna clásica estriada con capitel y basa dorada para enmarcar el salón de gala.
 */
function ClassicalColumn({ side = 'left' }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-y-0 ${
        side === 'left' ? 'left-0' : 'right-0'
      } hidden w-12 flex-col items-center justify-between xl:flex`}
    >
      {/* Capitel dorado */}
      <div className="h-5 w-full border-b border-gold-300/45 bg-gradient-to-b from-gold-300/25 via-ink-800/90 to-ink-900/90 shadow-lg" />
      {/* Fuste estriado */}
      <div className="museum-pilaster w-9 flex-1 opacity-85" />
      {/* Basa clásica */}
      <div className="h-6 w-full border-t border-gold-300/40 bg-gradient-to-t from-gold-400/20 via-ink-800/90 to-ink-900/90" />
    </div>
  );
}

/**
 * Cordón de terciopelo azul real con postes dorados de gala.
 */
function GalaStanchion({ className = '' }) {
  return (
    <svg viewBox="0 0 180 56" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="galaBrass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#946e2f" />
          <stop offset="50%" stopColor="#faf0d4" />
          <stop offset="100%" stopColor="#72521e" />
        </linearGradient>
        <linearGradient id="galaVelvet" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#457ae0" />
          <stop offset="55%" stopColor="#1e3c78" />
          <stop offset="100%" stopColor="#0b1938" />
        </linearGradient>
      </defs>
      <path d="M22 16 Q90 48 158 16" fill="none" stroke="rgba(2,8,24,0.65)" strokeWidth="7" strokeLinecap="round" transform="translate(0, 2)" />
      <path d="M22 16 Q90 48 158 16" fill="none" stroke="url(#galaVelvet)" strokeWidth="5.5" strokeLinecap="round" />
      <rect x="18" y="14" width="6" height="38" rx="1" fill="url(#galaBrass)" />
      <circle cx="21" cy="12" r="5" fill="url(#galaBrass)" />
      <ellipse cx="21" cy="52" rx="12" ry="3.2" fill="url(#galaBrass)" />
      <rect x="156" y="14" width="6" height="38" rx="1" fill="url(#galaBrass)" />
      <circle cx="159" cy="12" r="5" fill="url(#galaBrass)" />
      <ellipse cx="159" cy="52" rx="12" ry="3.2" fill="url(#galaBrass)" />
    </svg>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const { token, session, status, error, logout, retry, clearError } = usePlayer();
  const publicEnabled = !session && status === 'idle';
  const { game: publicGame, status: publicStatus, error: publicError, reload } =
    usePublicGame(publicEnabled);

  const [selectedGame, setSelectedGame] = useState('puzzle');
  const [puzzleLive, setPuzzleLive] = useState(null);
  const [memoryPublic, setMemoryPublic] = useState(null);
  const [wordSearchPublic, setWordSearchPublic] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const opts = token ? { token } : {};
    const loadStates = () => {
      Promise.allSettled([
        request('/api/game/state', opts),
        request('/api/memory/state', opts),
        request('/api/wordsearch/state', opts),
      ]).then(([puzRes, memRes, wsRes]) => {
        if (cancelled) return;
        if (puzRes.status === 'fulfilled') setPuzzleLive(puzRes.value?.game || null);
        if (memRes.status === 'fulfilled') setMemoryPublic(memRes.value?.game || null);
        if (wsRes.status === 'fulfilled') setWordSearchPublic(wsRes.value?.game || null);
      });
    };
    loadStates();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadStates();
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [token]);

  const game = puzzleLive || session?.game || publicGame;

  if (status === 'loading') {
    return <LoadingScreen label="Recuperando tu pase de gala…" />;
  }

  if (status === 'error') {
    return (
      <ErrorState
        title="No pudimos recuperar tu sesión"
        message={error?.message || 'Revisa tu conexión e inténtalo otra vez.'}
        onRetry={retry}
        retryLabel="Reintentar"
      >
        <button type="button" onClick={logout} className="btn-ghost w-full">
          Ingresar con otro nombre
        </button>
      </ErrorState>
    );
  }

  if (!session) {
    if (publicStatus === 'error') {
      return (
        <ErrorState
          title="No pudimos abrir la galería"
          message={publicError?.message || 'Revisa tu conexión e inténtalo otra vez.'}
          onRetry={reload}
        />
      );
    }
    if (publicStatus !== 'ready') {
      return <LoadingScreen label="Abriendo el salón de gala del museo…" />;
    }
  }

  const branding = game?.branding;
  const eventName = branding?.eventName || 'La Noche del Museo';
  const eventSubtitle = branding?.eventSubtitle || 'Hotel Jardines del Lago';

  const puzzleStatus = statusBadge(game?.round?.status, Boolean(game?.winner));
  const memoryStatus = statusBadge(memoryPublic?.round?.status, Boolean(memoryPublic?.winner));
  const wordSearchStatus = statusBadge(
    wordSearchPublic?.round?.status,
    Boolean(wordSearchPublic?.winner),
  );

  const capacityFor = (state) => {
    const maxPlayers = Math.max(0, Number(state?.maxPlayers || 0));
    const seatsUsed = Math.max(0, Number(state?.seatsUsed || 0));
    const hasSeat = Boolean(state?.hasSeat);
    const isFull = maxPlayers > 0 && seatsUsed >= maxPlayers;
    return { maxPlayers, seatsUsed, hasSeat, isFull, blocked: isFull && !hasSeat };
  };

  const puzzleCap = capacityFor(game);
  const memoryCap = capacityFor(memoryPublic);
  const wsCap = capacityFor(wordSearchPublic);

  const badgeWithCapacity = (base, cap) => {
    if (cap.blocked) {
      return {
        label: `Llena · ${cap.seatsUsed}/${cap.maxPlayers}`,
        live: false,
        tone: 'border-danger/60 bg-danger/15 text-danger',
      };
    }
    if (cap.hasSeat && cap.maxPlayers > 0) {
      return {
        label: `Tu lugar · ${cap.seatsUsed}/${cap.maxPlayers}`,
        live: true,
        tone: 'border-success/50 bg-success/15 text-success',
      };
    }
    return base;
  };

  const GAMES = [
    {
      key: 'puzzle',
      numeral: 'Sala I · Galería de Pinturas',
      title: 'Rompecabezas',
      route: '/play',
      icon: Puzzle,
      available: !puzzleCap.blocked,
      cap: puzzleCap,
      badge: badgeWithCapacity(puzzleStatus, puzzleCap),
      description: 'Arma las obras clásicas pieza por pieza en su marco dorado y compite por completar la exhibición primero.',
      meta: `${game?.targetPuzzles || 1} ${(game?.targetPuzzles || 1) === 1 ? 'obra' : 'obras'} para ganar`,
    },
    {
      key: 'memory',
      numeral: 'Sala II · Salón de Reliquias',
      title: 'Memoria',
      route: '/memory',
      icon: Brain,
      available: !memoryCap.blocked,
      cap: memoryCap,
      badge: badgeWithCapacity(memoryStatus, memoryCap),
      description: 'Descubre las parejas de retratos y reliquias del museo con el menor número de movimientos y tiempo récord.',
      meta: memoryPublic
        ? `${memoryPublic.difficultyLabel} · ${memoryPublic.cols}×${memoryPublic.rows} (${memoryPublic.totalPairs} parejas)`
        : '4×3 · 4×4 · 6×4',
    },
    {
      key: 'wordsearch',
      numeral: 'Sala III · Archivo de Letras',
      title: 'Sopa de Letras',
      route: '/wordsearch',
      icon: Grid2x2,
      available: !wsCap.blocked,
      cap: wsCap,
      badge: badgeWithCapacity(wordSearchStatus, wsCap),
      description: 'Encuentra las palabras ocultas en todas las direcciones trazando sobre el tablero de la colección.',
      meta: wordSearchPublic
        ? `${wordSearchPublic.themeLabel} · ${wordSearchPublic.gridSize}×${wordSearchPublic.gridSize} (${wordSearchPublic.wordCount} palabras)`
        : '10×10 · 12×12 · 15×15',
    },
  ];

  const firstOpen = GAMES.find((item) => item.available) || GAMES[0];
  const currentSelected = GAMES.find((item) => item.key === selectedGame);
  const activeChoice = currentSelected?.available ? currentSelected : firstOpen;

  const handleSelectCard = (item) => {
    if (!item.available) return;
    setSelectedGame(item.key);
    if (session && item.route) {
      navigate(item.route);
    } else {
      document.getElementById('nombre')?.focus();
    }
  };

  const isLongSubtitle = eventSubtitle.length > 34;

  const header = (
    <header className="relative z-20 border-b border-gold-400/25 bg-ink-950/75 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8 sm:py-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <BrandMark logoUrl={branding?.logoUrl} name={eventName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-base font-semibold leading-tight text-cream-50 sm:text-xl">
              {eventName}
            </p>
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-gold-300/90">
              {isLongSubtitle ? 'Hotel Jardines del Lago · Velada de Gala' : `${eventSubtitle} · Velada de Gala`}
            </p>
          </div>
        </div>
        <Link
          to="/tv"
          className="btn-secondary !min-h-[38px] !px-3 !py-1.5 !text-xs shrink-0 sm:!px-3.5"
          aria-label="Abrir pantalla del salón (modo TV)"
        >
          <Tv size={15} aria-hidden="true" />
          <span className="hidden sm:inline">Pantalla del salón</span>
        </Link>
      </div>
      {/* Riel dorado fino de galería */}
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-gold-300/65 to-transparent" aria-hidden="true" />
    </header>
  );

  const footer = (
    <footer className="relative z-10 border-t border-gold-400/15 bg-ink-950/55 px-5 py-4 sm:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 text-[11px] text-cream-400 sm:flex-row">
        <p className="tracking-[0.06em]">
          Colección Nocturna de Gala · <span className="text-gold-300">{eventName}</span> · {eventSubtitle}
        </p>
        <div className="flex items-center gap-4">
          <Link to="/tv" className="transition-colors hover:text-gold-300">
            Pantalla del salón
          </Link>
          <span aria-hidden="true" className="h-3 w-px bg-gold-400/25" />
          <Link to="/admin" className="transition-colors hover:text-gold-300">
            Panel del anfitrión
          </Link>
        </div>
      </div>
    </footer>
  );

  return (
    <GalleryLayout header={header} footer={footer}>
      {error && !session ? (
        <div className="mx-auto w-full max-w-6xl px-5 pt-2 sm:px-8">
          <InlineNotice type="info" onClose={clearError}>
            {error}
          </InlineNotice>
        </div>
      ) : null}

      <div className="gala-arch-backdrop relative flex-1 overflow-hidden">
        {/* Columnas clásicas de museo en los laterales */}
        <ClassicalColumn side="left" />
        <ClassicalColumn side="right" />

        {/* Arco arquitectónico clásico sutil detrás del escenario */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 500"
          preserveAspectRatio="none"
          className="pointer-events-none absolute left-1/2 top-0 h-[440px] w-full max-w-6xl -translate-x-1/2 opacity-35"
        >
          <path
            d="M120 500 V240 A480 220 0 0 1 1080 240 V500"
            fill="none"
            stroke="rgba(240, 216, 158, 0.35)"
            strokeWidth="1.5"
          />
          <path
            d="M148 500 V248 A452 198 0 0 1 1052 248 V500"
            fill="none"
            stroke="rgba(240, 216, 158, 0.18)"
            strokeWidth="1"
            strokeDasharray="6 6"
          />
        </svg>

        {/* Partículas doradas flotantes de gala */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="museum-mote h-1.5 w-1.5" style={{ left: '14%', top: '24%', animationDelay: '0s' }} />
          <div className="museum-mote h-2 w-2" style={{ left: '84%', top: '20%', animationDelay: '1.6s' }} />
          <div className="museum-mote h-1.5 w-1.5" style={{ left: '48%', top: '12%', animationDelay: '3.0s' }} />
          <div className="museum-mote h-2 w-2" style={{ left: '22%', top: '76%', animationDelay: '4.4s' }} />
          <div className="museum-mote h-1.5 w-1.5" style={{ left: '74%', top: '70%', animationDelay: '2.2s' }} />
        </div>

        {/* Cordones de terciopelo en los extremos inferiores en escritorio */}
        <GalaStanchion className="pointer-events-none absolute bottom-1 left-14 hidden w-40 opacity-75 xl:block" />
        <GalaStanchion className="pointer-events-none absolute bottom-1 right-14 hidden w-40 opacity-75 xl:block" />

        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-[max(4rem,env(safe-area-inset-bottom))] pt-5 sm:px-8 sm:pt-7 lg:pb-16">
          {/* Encabezado curatorial de Museo de Gala (sin desbordar en pantallas pequeñas) */}
          <section className="mx-auto max-w-3xl text-center animate-rise-in">
            <GalaMuseumCrest />
            <p className="eyebrow mt-3">
              {isLongSubtitle ? 'Velada de Gala · Hotel Jardines del Lago' : `Velada de Gala · ${eventSubtitle}`}
            </p>
            <h1 className="mt-1.5 font-display text-[clamp(2.15rem,7.2vw,4.1rem)] font-semibold leading-[0.98] text-cream-50">
              Salón de <span className="gala-text-shimmer italic">Exhibiciones</span>
            </h1>
            {isLongSubtitle ? (
              <p className="mx-auto mt-2 max-w-lg font-display text-base italic leading-snug text-gold-200/95 sm:text-lg">
                {eventSubtitle}
              </p>
            ) : null}
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-cream-300 sm:text-sm">
              Registra tu pase de invitado y compite en vivo en cualquiera de nuestras tres salas de gala.
            </p>
          </section>

          {/* Layout principal: 3 salas enmarcadas sin desbordamiento + Pase VIP de Invitado */}
          <div className="mt-6 grid items-start gap-6 sm:mt-8 lg:grid-cols-[1.22fr_0.78fr] lg:gap-10">
            {/* Catálogo de las 3 salas de exhibición (estructura Stitch sin cortes en 360-390px) */}
            <section aria-label="Salas de juego del museo" className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {GAMES.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = activeChoice.key === item.key && item.available;
                const showFooterSeats = item.cap.maxPlayers > 0 && !item.cap.hasSeat && !item.cap.blocked;

                return (
                  <article
                    key={item.key}
                    onClick={() => handleSelectCard(item)}
                    role={item.available ? 'button' : undefined}
                    tabIndex={item.available ? 0 : undefined}
                    aria-disabled={!item.available}
                    onKeyDown={(e) => {
                      if (item.available && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        handleSelectCard(item);
                      }
                    }}
                    style={{ animationDelay: `${idx * 95}ms` }}
                    className={`group gala-exhibit-card game-card-interactive animate-card-enter relative min-w-0 overflow-hidden rounded-[22px] p-1.5 transition-transform active:scale-[0.985] ${
                      item.available
                        ? 'cursor-pointer hover:border-gold-300/75 hover:shadow-[0_26px_60px_-20px_rgba(74,132,235,0.48)]'
                        : 'cursor-not-allowed opacity-65'
                    } ${
                      isSelected
                        ? '!border-gold-300/85 shadow-[0_22px_55px_-20px_rgba(235,208,146,0.42)] ring-1 ring-gold-300/50'
                        : ''
                    }`}
                  >
                    <div className="gala-exhibit-inner relative rounded-[16px] px-4 py-4 sm:px-5 sm:py-5">
                      {/* Filigranas discretas despejadas del contenido */}
                      <GalaCorner className="left-1 top-1 !h-3 !w-3 opacity-70" />
                      <GalaCorner className="right-1 top-1 !h-3 !w-3 opacity-70" flip="scaleX(-1)" />
                      <GalaCorner className="bottom-1 left-1 !h-3 !w-3 opacity-70" flip="scaleY(-1)" />
                      <GalaCorner className="bottom-1 right-1 !h-3 !w-3 opacity-70" flip="scale(-1, -1)" />

                      {/* Fila 1: Sala + Badge de estado (nunca compite con el título) */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="min-w-0 flex-1 truncate text-[10px] font-bold uppercase tracking-[0.16em] text-gold-300/90">
                          {item.numeral}
                        </p>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] tabular-nums ${item.badge.tone}`}
                        >
                          {item.badge.live ? (
                            <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75" />
                              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
                            </span>
                          ) : null}
                          {item.badge.label}
                        </span>
                      </div>

                      {/* Fila 2: Ícono dorado + Título completo con respiro */}
                      <div className="mt-3 flex items-center gap-3.5">
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105 ${
                            isSelected
                              ? 'scale-105 border-gold-300/80 bg-gradient-to-br from-gold-300/30 to-gold-600/15 text-gold-100 shadow-[0_0_24px_-4px_rgba(240,216,158,0.55)]'
                              : 'border-gold-400/35 bg-ink-950/75 text-gold-300'
                          }`}
                        >
                          <Icon size={21} aria-hidden="true" />
                        </span>
                        <h2 className="min-w-0 flex-1 truncate font-display text-[1.6rem] font-semibold leading-tight text-cream-50 sm:text-[1.85rem]">
                          {item.title}
                        </h2>
                      </div>

                      {/* Fila 3: Descripción concisa */}
                      <p className="mt-3 text-xs leading-relaxed text-cream-200/90 sm:text-sm">
                        {item.description}
                      </p>

                      {/* Fila 4: Metadatos + CTA animado */}
                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-gold-400/15 pt-3">
                        <div className="flex min-w-0 flex-wrap items-center gap-2 text-[11px] font-medium text-cream-400">
                          <span className="truncate">{item.meta}</span>
                          {showFooterSeats ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gold-400/30 bg-ink-950/60 px-2 py-0.5 text-[10px] font-bold text-gold-200 tabular-nums">
                              <Users size={11} aria-hidden="true" />
                              {item.cap.seatsUsed}/{item.cap.maxPlayers}
                            </span>
                          ) : null}
                        </div>

                        {item.cap.blocked ? (
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-danger">
                            <Lock size={13} aria-hidden="true" />
                            Cupo completo
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-gold-200">
                            {session
                              ? item.cap.hasSeat
                                ? `Volver a ${item.title}`
                                : `Ingresar`
                              : isSelected
                                ? 'Seleccionada'
                                : `Elegir`}
                            <ArrowRight
                              size={14}
                              aria-hidden="true"
                              className="transition-transform duration-200 group-hover:translate-x-1"
                            />
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Columna derecha: Pase VIP de Invitado de Gala */}
            <div className="relative mx-auto w-full max-w-md lg:sticky lg:top-6 lg:mx-0 lg:max-w-none animate-card-enter" style={{ animationDelay: '220ms' }}>
              {session ? (
                <section className="gala-pass-card rounded-[26px] p-6 sm:p-7" aria-label="Pase de invitado de gala">
                  <GalaCorner className="left-2.5 top-2.5" />
                  <GalaCorner className="right-2.5 top-2.5" flip="scaleX(-1)" />
                  <GalaCorner className="bottom-2.5 left-2.5" flip="scaleY(-1)" />
                  <GalaCorner className="bottom-2.5 right-2.5" flip="scale(-1, -1)" />

                  <div className="flex items-center gap-3.5">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-gold-300/60 bg-gold-500/15 text-gold-200 shadow-[0_0_24px_-6px_rgba(240,216,158,0.5)]">
                      <UserCheck size={22} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="eyebrow">Pase de Gala Activo</p>
                      <h2 className="truncate font-display text-[2rem] font-semibold leading-tight text-cream-50">
                        {session.player?.displayName}
                      </h2>
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-cream-300">
                    Tu invitación oficial está confirmada. Elige la sala a la que deseas entrar para competir en directo:
                  </p>

                  <div className="gala-ticket-divider my-5" aria-hidden="true" />

                  <div className="space-y-2.5">
                    {GAMES.map((item, idx) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          disabled={item.cap.blocked}
                          onClick={() => navigate(item.route)}
                          className={`${
                            idx === 0 && !item.cap.blocked
                              ? 'btn-primary'
                              : 'btn-secondary !border-gold-400/45 !text-gold-100'
                          } w-full !min-h-[50px] justify-between !px-5 ${
                            item.cap.blocked ? 'opacity-55 cursor-not-allowed' : ''
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Icon size={18} aria-hidden="true" />
                            <span>
                              Sala {idx === 0 ? 'I' : idx === 1 ? 'II' : 'III'} · {item.title}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-2 text-xs font-bold">
                            {item.cap.maxPlayers > 0 ? (
                              <span className="tabular-nums opacity-90">
                                {item.cap.blocked
                                  ? `Llena (${item.cap.seatsUsed}/${item.cap.maxPlayers})`
                                  : `${item.cap.seatsUsed}/${item.cap.maxPlayers}`}
                              </span>
                            ) : null}
                            {item.cap.blocked ? (
                              <Lock size={15} aria-hidden="true" />
                            ) : (
                              <ArrowRight size={17} aria-hidden="true" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-gold-400/15 pt-4">
                    <span className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-gold-300/75">
                      Admisión · {eventSubtitle}
                    </span>
                    <button
                      type="button"
                      onClick={logout}
                      className="btn-ghost !min-h-[34px] !px-2.5 text-xs text-cream-400"
                    >
                      <LogOut size={13} aria-hidden="true" />
                      Cambiar
                    </button>
                  </div>
                </section>
              ) : (
                <>
                  <OnboardingForm
                    game={game}
                    onGameRefresh={reload}
                    targetGame={activeChoice.key}
                    targetRoute={activeChoice.route || '/play'}
                    targetLabel={activeChoice.title}
                    targetBlocked={activeChoice.cap.blocked}
                    targetCapacity={activeChoice.cap}
                  />
                  <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-cream-400">
                    <ShieldCheck size={13} className="text-success" aria-hidden="true" />
                    Invitación oficial · un solo pase para las tres salas
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </GalleryLayout>
  );
}
