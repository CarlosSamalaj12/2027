import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Brain, Check, Clock, Copy, Crown, Grid2x2, Puzzle, QrCode, Sparkles, Trophy, Users } from 'lucide-react';
import { BrandMark } from '../components/BrandMark.jsx';
import { LoadingScreen } from '../components/LoadingScreen.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { Confetti } from '../components/Confetti.jsx';
import { CountdownOverlay } from '../components/CountdownOverlay.jsx';
import { Modal } from '../components/Modal.jsx';
import { QrCodeBox } from '../components/QrCodeBox.jsx';
import { useRoundCountdown } from '../hooks/useRoundCountdown.js';
import { assetUrl } from '../services/api.js';
import { useLeaderboard } from '../features/leaderboard/hooks/useLeaderboard.js';
import { LeaderboardList } from '../features/leaderboard/components/LeaderboardList.jsx';

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  return {
    time: now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
    date: now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }),
  };
}

function useWakeLock() {
  useEffect(() => {
    let lock = null;
    let disposed = false;

    const request = async () => {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
      try {
        const acquired = await navigator.wakeLock.request('screen');
        if (disposed) {
          acquired.release().catch(() => {});
          return;
        }
        lock = acquired;
      } catch {
        // El navegador puede rechazar wake lock (batería baja, pestaña en segundo plano).
      }
    };

    request();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') request();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (lock) lock.release().catch(() => {});
    };
  }, []);
}

function ArtworkShowcase({ game, snapshot }) {
  const preview = game.puzzles?.[0] || null;
  const leader = snapshot?.top?.[0] || null;
  const target = game.targetPuzzles || 0;
  const promo = game.promo || {};

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">La noche en curso</p>
          <h2 className="mt-1 font-display text-[clamp(1.7rem,2.8vw,3.6rem)] font-semibold leading-[0.95] text-cream-50">
            Obra <span className="text-gold-gradient italic">en exhibición</span>
          </h2>
        </div>
        {leader ? (
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-gold-500/25 bg-gold-500/10 px-3 py-1.5 text-[clamp(0.65rem,0.85vw,1rem)] font-semibold text-gold-200 sm:inline-flex">
            <Crown size={14} aria-hidden="true" />
            Lidera {leader.displayName}
          </span>
        ) : null}
      </div>

      <div className="gold-frame mt-[clamp(0.7rem,1.4vh,1.4rem)] overflow-hidden lg:min-h-[150px] lg:flex-1">
        <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-[4px] bg-[radial-gradient(circle_at_50%_35%,#1d3768,#081124_75%)] lg:aspect-auto lg:h-full">
          {preview ? (
            <img
              src={assetUrl(preview.imageUrl)}
              alt={`Obra en exhibición: ${preview.title}`}
              className="h-full w-full object-cover lg:object-contain"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 px-6 text-center">
              <Sparkles size={38} className="text-gold-300/70" aria-hidden="true" />
              <p className="font-display text-[clamp(1.4rem,2.2vw,2.6rem)] text-cream-100">
                La galería está por abrir
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-[clamp(0.6rem,1.3vh,1.2rem)] flex shrink-0 items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate font-display text-[clamp(1.4rem,2.2vw,2.8rem)] font-semibold leading-tight text-cream-50">
            {preview?.title || 'Primera obra, muy pronto'}
          </p>
          <p className="mt-0.5 truncate text-[clamp(0.68rem,0.92vw,1.05rem)] text-cream-300">
            {preview
              ? `${preview.cols} × ${preview.rows} · ${preview.pieceCount} piezas · Imagen WebP optimizada`
              : 'El anfitrión está colocando las primeras obras de la noche.'}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[clamp(0.58rem,0.72vw,0.85rem)] font-bold uppercase tracking-[0.18em] text-gold-400">
            Para ganar
          </p>
          <p className="font-sans text-[clamp(1.4rem,2.1vw,2.6rem)] font-extrabold leading-none text-cream-50 tabular-nums">
            {target} <span className="font-sans text-[0.52em] font-medium text-cream-300">obras</span>
          </p>
        </div>
      </div>

      {promo.title ? (
        <div className="mt-[clamp(0.5rem,1vh,0.9rem)] flex shrink-0 items-center gap-2 border-t border-cream-50/8 pt-[clamp(0.45rem,0.9vh,0.8rem)] text-[clamp(0.68rem,0.9vw,1.05rem)] text-cream-300">
          <Sparkles size={15} className="shrink-0 text-gold-400" aria-hidden="true" />
          <span className="truncate">
            Premio del hotel: <strong className="font-semibold text-gold-200">{promo.title}</strong>
          </span>
        </div>
      ) : null}
    </div>
  );
}

function WinnerShowcase({ winner, game }) {
  const target = game.targetPuzzles || 0;
  const promo = game.promo || {};
  const links = Array.isArray(promo.links) ? promo.links : [];
  const wonTime = winner.wonAt
    ? new Date(winner.wonAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    : '';
  const banner = promo.bannerUrl ? assetUrl(promo.bannerUrl) : null;

  return (
    <div key={winner.playerId} className="thin-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto pr-0.5 animate-rise-in">
      <div className="flex shrink-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-2">
            <Trophy size={14} aria-hidden="true" />
            Obra maestra completada
          </p>
          <h2 className="mt-1 font-display text-[clamp(2rem,3.6vw,4.7rem)] font-semibold leading-[0.9] text-cream-50">
            ¡Tenemos <span className="text-gold-gradient italic">ganador</span>!
          </h2>
        </div>
        <div className="hidden h-[clamp(2.6rem,4vw,4.6rem)] w-[clamp(2.6rem,4vw,4.6rem)] shrink-0 items-center justify-center rounded-full border border-gold-300/50 bg-gradient-to-br from-gold-200 to-gold-500 text-ink-900 shadow-[0_0_40px_-8px_rgba(226,192,125,0.8)] sm:flex">
          <Crown size="52%" aria-hidden="true" />
        </div>
      </div>

      <p className="mt-[clamp(0.4rem,0.9vh,0.9rem)] shrink-0 truncate font-display text-[clamp(1.9rem,3.2vw,4.1rem)] italic leading-none text-gold-200">
        {winner.displayName}
      </p>
      <p className="mt-1.5 shrink-0 text-[clamp(0.7rem,0.95vw,1.1rem)] text-cream-300">
        Complet{target === 1 ? 'ó el rompecabezas' : `ó los ${target} rompecabezas`}
        {wonTime ? ` · ${wonTime} h` : ''}
      </p>

      <div className="gold-frame mt-[clamp(0.65rem,1.3vh,1.3rem)] min-h-[120px] flex-1">
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[4px] bg-[#0b1730]">
          {banner ? (
            <img
              src={banner}
              alt={`Promoción del hotel: ${promo.title || 'beneficios para invitados'}`}
              className="h-full w-full object-contain"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 bg-[radial-gradient(circle_at_70%_30%,rgba(235,208,146,0.32),transparent_55%),linear-gradient(135deg,#0c1933,#1e3b73)] px-6 py-8 text-center">
              <Sparkles size={32} className="text-gold-300" aria-hidden="true" />
              <p className="font-display text-[clamp(1.3rem,2vw,2.4rem)] text-cream-50">Un premio del hotel</p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-[clamp(0.55rem,1.1vh,1rem)] shrink-0">
        <p className="font-display text-[clamp(1.2rem,1.9vw,2.4rem)] font-semibold leading-tight text-cream-50">
          {promo.title || 'Una noche para recordar'}
        </p>
        {promo.text ? (
          <p className="mt-1 line-clamp-2 text-[clamp(0.68rem,0.9vw,1.05rem)] leading-relaxed text-cream-300">
            {promo.text}
          </p>
        ) : null}
        {links.length > 0 ? (
          <div className="mt-[clamp(0.4rem,0.8vh,0.8rem)] flex flex-wrap gap-1.5">
            {links.slice(0, 4).map((link) => (
              <span
                key={link.id}
                className="rounded-full border border-gold-500/25 bg-gold-500/10 px-[clamp(0.55rem,0.8vw,1rem)] py-[clamp(0.15rem,0.3vh,0.35rem)] text-[clamp(0.6rem,0.8vw,0.95rem)] font-semibold text-gold-200"
              >
                {link.label}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Modo "TV de salón": vista de solo lectura para proyectar en la fiesta.
 * Muestra la tabla en vivo, el ganador y la promoción WebP del hotel.
 */
export default function TvPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawMode = searchParams.get('game');
  const gameMode = rawMode === 'memory' ? 'memory' : rawMode === 'wordsearch' ? 'wordsearch' : 'puzzle';
  const isMemory = gameMode === 'memory';
  const isWordSearch = gameMode === 'wordsearch';

  const { game, snapshot, status, connection, error, reload } = useLeaderboard({
    limit: 30,
    pollMs: 2500,
    gameMode,
  });
  const round = useRoundCountdown(game?.round);
  const clock = useClock();
  useWakeLock();

  const [burst, setBurst] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const previousWinnerRef = useRef(undefined);
  const winnerId = game?.winner?.playerId || null;

  useEffect(() => {
    const previous = previousWinnerRef.current;
    previousWinnerRef.current = winnerId;

    if (!winnerId) {
      setBurst(false);
      return undefined;
    }

    // previous === null: acaba de aparecer el primer ganador tras una partida sin ganador.
    // previous === undefined: la TV cargó con un ganador ya existente; no se repite el confeti.
    const isNewWinner = previous === null || (previous !== undefined && previous !== winnerId);
    if (!isNewWinner) return undefined;

    setBurst(true);
    const timer = window.setTimeout(() => setBurst(false), 6500);
    return () => window.clearTimeout(timer);
  }, [winnerId]);

  if (status === 'error' && !game) {
    return (
      <ErrorState
        title="La pantalla del salón no pudo conectarse"
        message={error?.message || 'Revisa la conexión del equipo que proyecta y vuelve a intentarlo.'}
        onRetry={reload}
        retryLabel="Reintentar conexión"
      />
    );
  }

  if (!game) {
    return <LoadingScreen label="Encendiendo la pantalla del salón…" />;
  }

  const branding = game.branding || {};
  const eventName = branding.eventName || 'La Noche del Museo';
  const eventSubtitle = branding.eventSubtitle || 'Rompecabezas en vivo';
  const target = isMemory ? game.totalPairs || 0 : isWordSearch ? game.wordCount || 0 : game.targetPuzzles || 0;
  const top = snapshot?.top || [];
  const totalPlayers = snapshot?.totalPlayers ?? 0;
  const onlineCount = snapshot?.onlineCount ?? totalPlayers;
  const finishedCount = snapshot?.finishedCount ?? 0;
  const isWaiting = !game.winner && (round.status === 'waiting' || round.status === 'countdown');
  const onlinePlayers = top.filter((entry) => entry.online !== false);
  const isOnline = connection === 'online';
  const liveLabel = isOnline
    ? 'En vivo'
    : connection === 'offline'
      ? 'Sin conexión'
      : connection === 'polling'
        ? 'Sincronizando'
        : 'Reconectando';
  const liveDot = isOnline
    ? 'bg-success'
    : connection === 'offline' || connection === 'unauthorized'
      ? 'bg-danger'
      : 'bg-gold-400';
  const joinUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const isLongSubtitle = eventSubtitle.length > 36;

  const handleCopyJoinUrl = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Sin efecto.
    }
  };

  return (
    <div className="tv-screen museum-bg museum-grid relative flex w-full flex-col overflow-x-hidden">
      {/* Halos ambientales contenidos en overflow-hidden para evitar cualquier desborde lateral en móvil */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-1/4 h-[42vw] w-[42vw] rounded-full bg-museum/15 blur-3xl" />
        <div className="absolute -right-24 top-0 h-[38vw] w-[38vw] rounded-full bg-gold-500/12 blur-3xl" />
        <div className="museum-mote h-1.5 w-1.5" style={{ left: '14%', top: '18%', animationDelay: '0s' }} />
        <div className="museum-mote h-1.5 w-1.5" style={{ left: '84%', top: '24%', animationDelay: '2.1s' }} />
        <div className="museum-mote h-1.5 w-1.5" style={{ left: '62%', top: '76%', animationDelay: '3.6s' }} />
      </div>

      <Confetti active={burst} duration={6000} className="z-50" />
      <CountdownOverlay
        open={round.status === 'countdown'}
        secondsLeft={round.secondsLeft}
        targetPuzzles={target}
        variant="tv"
      />

      <header className="safe-top relative z-10 flex shrink-0 flex-col gap-2.5 px-4 pb-2 pt-3 lg:flex-row lg:items-center lg:justify-between lg:gap-5 lg:px-[clamp(1rem,2.2vw,3rem)] lg:pb-[clamp(0.4rem,1vh,0.9rem)] lg:pt-[clamp(0.7rem,1.8vh,1.7rem)]">
        <div className="flex min-w-0 items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 lg:gap-[clamp(0.6rem,1vw,1.2rem)]">
            <Link
              to="/"
              aria-label="Volver al menú principal"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold-400/35 bg-ink-950/75 text-gold-200 transition hover:border-gold-300/70 lg:hidden"
            >
              <ArrowLeft size={16} aria-hidden="true" />
            </Link>
            <BrandMark
              logoUrl={branding.logoUrl}
              name={eventName}
              size="md"
              className="!h-9 !w-9 shrink-0 lg:!h-[clamp(2.6rem,4.4vw,4.8rem)] lg:!w-[clamp(2.6rem,4.4vw,4.8rem)]"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-lg font-semibold leading-tight text-cream-50 lg:text-[clamp(1.6rem,3vw,3.8rem)] lg:leading-[0.95]">
                {eventName}
              </p>
              <p className="truncate text-[9.5px] font-bold uppercase tracking-[0.16em] text-gold-400 lg:mt-0.5 lg:text-[clamp(0.62rem,0.9vw,1.05rem)]">
                {isLongSubtitle ? 'Hotel Jardines del Lago · En vivo' : `${eventSubtitle} · Pantalla del salón`}
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gold-500/25 bg-ink-950/65 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-cream-100 backdrop-blur-sm lg:hidden">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              {isOnline ? <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${liveDot}`} /> : null}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${liveDot}`} />
            </span>
            {liveLabel}
          </span>
        </div>

        <div className="flex w-full shrink-0 items-center justify-between gap-2 lg:w-auto lg:gap-[clamp(0.6rem,1.2vw,1.6rem)]">
          <div
            role="tablist"
            aria-label="Seleccionar sala en pantalla TV"
            className="grid w-full grid-cols-3 items-center rounded-full border border-gold-500/30 bg-ink-950/70 p-1 backdrop-blur-sm lg:inline-flex lg:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isMemory && !isWordSearch}
              onClick={() => setSearchParams({})}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition lg:px-3 lg:py-1 lg:text-[clamp(0.6rem,0.8vw,0.95rem)] ${
                !isMemory && !isWordSearch ? 'bg-gold-400/25 text-gold-100 shadow-sm' : 'text-cream-300 hover:text-cream-100'
              }`}
            >
              <Puzzle size={13} aria-hidden="true" />
              <span className="truncate">Rompecabezas</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isMemory}
              onClick={() => setSearchParams({ game: 'memory' })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition lg:px-3 lg:py-1 lg:text-[clamp(0.6rem,0.8vw,0.95rem)] ${
                isMemory ? 'bg-gold-400/25 text-gold-100 shadow-sm' : 'text-cream-300 hover:text-cream-100'
              }`}
            >
              <Brain size={13} aria-hidden="true" />
              <span className="truncate">Memoria</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isWordSearch}
              onClick={() => setSearchParams({ game: 'wordsearch' })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition lg:px-3 lg:py-1 lg:text-[clamp(0.6rem,0.8vw,0.95rem)] ${
                isWordSearch ? 'bg-gold-400/25 text-gold-100 shadow-sm' : 'text-cream-300 hover:text-cream-100'
              }`}
            >
              <Grid2x2 size={13} aria-hidden="true" />
              <span className="truncate">Sopa</span>
            </button>
          </div>

          <div className="hidden text-right lg:block">
            <p className="font-sans text-[clamp(1.3rem,2.1vw,2.7rem)] font-extrabold leading-none text-cream-50 tabular-nums">
              {clock.time}
            </p>
            <p className="mt-0.5 text-[clamp(0.58rem,0.75vw,0.9rem)] capitalize text-cream-400">{clock.date}</p>
          </div>
          <span className="hidden items-center gap-2 rounded-full border border-gold-500/25 bg-ink-950/55 px-[clamp(0.65rem,1vw,1.2rem)] py-[clamp(0.3rem,0.55vh,0.55rem)] text-[clamp(0.65rem,0.85vw,1.05rem)] font-bold uppercase tracking-[0.14em] text-cream-100 backdrop-blur-sm lg:inline-flex">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              {isOnline ? <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${liveDot}`} /> : null}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${liveDot}`} />
            </span>
            {liveLabel}
          </span>
        </div>
      </header>

      <main
        key={gameMode}
        className="tv-layout animate-rise-in relative z-10 px-4 pb-[max(4.25rem,env(safe-area-inset-bottom))] lg:px-[clamp(1rem,2.2vw,3rem)] lg:pb-[clamp(0.8rem,2vh,1.8rem)]"
      >
        <section
          aria-label="Tabla de posiciones en vivo"
          className="tv-left glass-panel flex min-h-0 flex-col overflow-hidden rounded-[22px] p-4 lg:rounded-[clamp(1rem,1.4vw,2rem)] lg:p-[clamp(0.9rem,1.5vw,1.9rem)]"
        >
          <div className="flex shrink-0 flex-wrap items-end justify-between gap-2.5">
            <div className="min-w-0">
              <p className="eyebrow">{isWaiting ? 'Esperando inicio' : 'En directo'}</p>
              <h1 className="mt-1 font-display text-[1.75rem] font-semibold leading-[0.98] text-cream-50 lg:text-[clamp(1.7rem,2.8vw,3.6rem)] lg:leading-[0.95]">
                {isWaiting ? (
                  <>
                    Sala <span className="gala-text-shimmer italic">de espera</span>
                  </>
                ) : (
                  <>
                    Tabla <span className="gala-text-shimmer italic">de honor</span>
                  </>
                )}
              </h1>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {game.maxPlayers > 0 ? (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold tabular-nums lg:px-3 lg:py-1.5 lg:text-[clamp(0.62rem,0.82vw,1rem)] ${
                      game.isFull
                        ? 'border-danger/60 bg-danger/15 text-danger'
                        : 'border-gold-300/45 bg-gold-500/15 text-gold-100'
                    }`}
                  >
                    Cupo: {game.seatsUsed ?? 0}/{game.maxPlayers}
                    {game.isFull ? ' · Llena' : ''}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/25 bg-ink-950/55 px-2.5 py-1 text-[11px] font-semibold text-gold-200 lg:gap-2 lg:px-3 lg:py-1.5 lg:text-[clamp(0.62rem,0.82vw,1rem)]">
                  <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
                  <Users size={13} aria-hidden="true" />
                  {isWaiting
                    ? `${onlineCount} ${onlineCount === 1 ? 'conectado' : 'conectados'}`
                    : `${totalPlayers} ${totalPlayers === 1 ? 'invitado' : 'invitados'}`}
                </span>
              </div>
              {finishedCount > 0 && !isWaiting ? (
                <span className="text-[11px] text-cream-400 lg:text-[clamp(0.58rem,0.72vw,0.85rem)]">
                  {finishedCount} {finishedCount === 1 ? 'finalista' : 'finalistas'}
                </span>
              ) : null}
            </div>
          </div>

          <div className="my-3 h-px shrink-0 gold-line opacity-60 lg:my-[clamp(0.55rem,1.1vh,1rem)]" aria-hidden="true" />

          <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
            {isWaiting ? (
              onlinePlayers.length > 0 ? (
                <div className="flex flex-wrap content-start gap-2 pt-0.5 lg:gap-2.5">
                  {onlinePlayers.map((entry, idx) => (
                    <span
                      key={entry.playerId}
                      style={{ '--row-delay': `${Math.min(idx, 12) * 35}ms` }}
                      className="podium-row-enter inline-flex items-center gap-2 rounded-full border border-gold-400/35 bg-ink-950/60 px-3.5 py-1.5 text-sm font-semibold text-cream-50 shadow-sm lg:px-[clamp(0.85rem,1.2vw,1.5rem)] lg:py-[clamp(0.45rem,0.7vh,0.85rem)] lg:text-[clamp(0.85rem,1.35vw,1.7rem)]"
                    >
                      <span className="h-2 w-2 rounded-full bg-success shadow-[0_0_10px_rgba(158,212,168,0.8)] lg:h-2.5 lg:w-2.5" aria-hidden="true" />
                      {entry.displayName}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2.5 py-8 text-center lg:h-full lg:py-0">
                  <Clock size={32} className="animate-pulse text-gold-300/80" aria-hidden="true" />
                  <p className="font-display text-xl text-cream-100 lg:text-[clamp(1.3rem,2vw,2.4rem)]">
                    Escanea e ingresa desde tu celular
                  </p>
                  <p className="text-xs text-cream-300 lg:text-[clamp(0.75rem,1vw,1.2rem)]">
                    Tu nombre aparecerá aquí al conectarte a la sala.
                  </p>
                </div>
              )
            ) : (
              <>
                <div className="lg:hidden">
                  <LeaderboardList
                    entries={top.slice(0, 10)}
                    targetPuzzles={target}
                    size="compact"
                    emptyText="La carrera está por comenzar. ¡Toma tu lugar desde tu celular!"
                  />
                </div>
                <div className="hidden lg:block">
                  <LeaderboardList
                    entries={top.slice(0, 10)}
                    targetPuzzles={target}
                    size="tv"
                    emptyText="La carrera está por comenzar. ¡Toma tu lugar desde tu celular!"
                  />
                </div>
              </>
            )}
          </div>

          {/* Pie de la tabla: en TV muestra el QR directo; en móvil muestra regla limpia + botón para abrir QR */}
          <div className="mt-3.5 flex shrink-0 flex-col gap-2.5 border-t border-cream-50/10 pt-3 lg:mt-[clamp(0.5rem,1vh,0.9rem)] lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:pt-[clamp(0.5rem,1vh,0.9rem)]">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium leading-snug text-cream-200 lg:truncate lg:text-[clamp(0.66rem,0.86vw,1.02rem)] lg:font-semibold">
                {isMemory
                  ? `El primero en encontrar las ${target} parejas (${game.difficultyLabel}) gana la sala.`
                  : isWordSearch
                    ? `El primero en hallar las ${target} palabras (${game.themeLabel} · ${game.gridSize}×${game.gridSize}) gana.`
                    : `El primero en completar ${target} ${target === 1 ? 'obra' : 'obras'} se lleva el premio.`}
              </p>
              {joinUrl ? (
                <p className="mt-0.5 hidden truncate text-[clamp(0.6rem,0.78vw,0.92rem)] text-gold-300 lg:block">
                  Escanea el QR o entra en <strong className="font-bold text-gold-200">{joinUrl.replace(/^https?:\/\//i, '')}</strong>
                </p>
              ) : null}
            </div>

            {joinUrl ? (
              <>
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  className="btn-secondary !min-h-[40px] w-full !border-gold-400/40 !text-xs !text-gold-100 lg:hidden"
                >
                  <QrCode size={15} aria-hidden="true" />
                  Ver QR para compartir
                </button>

                <div className="hidden shrink-0 items-center gap-2.5 rounded-2xl border border-gold-300/45 bg-ink-950/75 p-2 shadow-lg lg:flex">
                  <div className="rounded-lg bg-white p-1">
                    <QrCodeBox value={joinUrl} size={78} margin={1} />
                  </div>
                  <div className="pr-1 text-left">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-gold-300">
                      Escanea
                    </p>
                    <p className="mt-0.5 text-xs font-semibold leading-tight text-cream-50">
                      Regístrate
                      <br />y juega
                    </p>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </section>

        <section
          aria-label={game.winner ? 'Ganador y promoción del hotel' : 'Sala en exhibición'}
          className={`tv-right glass-panel relative flex min-h-0 flex-col overflow-hidden rounded-[22px] p-4 lg:rounded-[clamp(1rem,1.4vw,2rem)] lg:p-[clamp(0.9rem,1.5vw,1.9rem)] ${
            game.winner ? 'border-gold-400/35 shadow-[0_0_60px_-24px_rgba(226,192,125,0.55)]' : ''
          }`}
        >
          {game.winner ? (
            <WinnerShowcase winner={game.winner} game={{ ...game, targetPuzzles: isMemory || isWordSearch ? 1 : target }} />
          ) : isWordSearch ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border border-gold-400/45 bg-gold-500/15 text-gold-200 shadow-[0_0_40px_rgba(226,190,118,0.28)]">
                <Grid2x2 size={38} aria-hidden="true" />
              </div>
              <p className="eyebrow mt-5">Sala III · Sopa de Letras</p>
              <h2 className="mt-1 font-display text-[clamp(2rem,3.4vw,4.2rem)] font-semibold leading-[0.95] text-cream-50">
                Letras del <span className="text-gold-gradient italic">Museo</span>
              </h2>
              <p className="mt-3 max-w-md text-[clamp(0.8rem,1.1vw,1.35rem)] text-cream-300">
                Tema <strong className="text-gold-200">{game.themeLabel}</strong> · Cuadrícula {game.gridSize}×{game.gridSize} ({game.wordCount} palabras ocultas).
              </p>
              {Array.isArray(game.words) && game.words.length > 0 ? (
                <div className="mt-5 flex max-w-md flex-wrap justify-center gap-2">
                  {game.words.slice(0, 12).map((w) => (
                    <span
                      key={w}
                      className="rounded-full border border-gold-400/30 bg-ink-950/60 px-3 py-1 text-[clamp(0.65rem,0.85vw,1rem)] font-bold tracking-[0.1em] text-gold-200"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : isMemory ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border border-gold-400/45 bg-gold-500/15 text-gold-200 shadow-[0_0_40px_rgba(226,190,118,0.28)]">
                <Brain size={38} aria-hidden="true" />
              </div>
              <p className="eyebrow mt-5">Sala II · Memotest en vivo</p>
              <h2 className="mt-1 font-display text-[clamp(2rem,3.4vw,4.2rem)] font-semibold leading-[0.95] text-cream-50">
                Memoria del <span className="text-gold-gradient italic">Museo</span>
              </h2>
              <p className="mt-3 max-w-md text-[clamp(0.8rem,1.1vw,1.35rem)] text-cream-300">
                Nivel <strong className="text-gold-200">{game.difficultyLabel}</strong> · Tablero {game.cols}×{game.rows} ({game.totalPairs} parejas de reliquias).
              </p>
              <div className="mt-6 grid grid-cols-4 gap-2.5 opacity-90">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    style={{ animationDelay: `${idx * 180}ms` }}
                    className="animate-soft-float flex h-[clamp(3.2rem,5.5vw,5.8rem)] w-[clamp(2.5rem,4.3vw,4.5rem)] items-center justify-center rounded-xl border border-gold-400/50 bg-gradient-to-b from-[#1e3b73] to-[#0a152c] shadow-lg"
                  >
                    <Sparkles size={16} className="text-gold-300/80" aria-hidden="true" />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <ArtworkShowcase game={game} snapshot={snapshot} />
          )}
        </section>
      </main>

      {/* Modal QR limpio para compartir desde móvil */}
      <Modal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        labelledBy="tv-qr-modal-title"
        className="glass-panel max-w-sm rounded-[26px] p-6 text-center"
      >
        <p className="eyebrow">Invitación al juego</p>
        <h2 id="tv-qr-modal-title" className="mt-1 font-display text-2xl font-semibold text-cream-50">
          Escanea para entrar
        </h2>
        <p className="mt-1.5 text-xs text-cream-300">
          Muestra este código a otros invitados para que entren directo a registrarse.
        </p>

        <div className="mt-4 inline-flex rounded-2xl border-2 border-gold-300/70 bg-white p-2.5 shadow-[0_18px_36px_-14px_rgba(235,208,146,0.45)]">
          <QrCodeBox value={joinUrl} size={210} />
        </div>

        <p className="mt-3 break-all text-xs font-semibold text-gold-200">{joinUrl}</p>

        <button
          type="button"
          onClick={handleCopyJoinUrl}
          className="btn-primary mt-4 w-full !min-h-[44px] !text-xs"
        >
          {copiedUrl ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          {copiedUrl ? 'Enlace copiado' : 'Copiar enlace del evento'}
        </button>
      </Modal>
    </div>
  );
}
