import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Crown, Frame, Trophy, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { BrandMark } from '../components/BrandMark.jsx';
import { LoadingScreen } from '../components/LoadingScreen.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { ProgressBar } from '../components/ProgressBar.jsx';
import { InlineNotice } from '../components/InlineNotice.jsx';
import { usePlayer } from '../store/PlayerContext.jsx';
import { usePlayerGame } from '../features/puzzle/hooks/usePlayerGame.js';
import { PuzzleBoard } from '../features/puzzle/components/PuzzleBoard.jsx';
import { WaitingLobby } from '../features/puzzle/components/WaitingLobby.jsx';
import { FinishedPanel } from '../features/puzzle/components/FinishedPanel.jsx';
import { CountdownOverlay } from '../components/CountdownOverlay.jsx';
import { RoomSeatGate } from '../components/RoomSeatGate.jsx';
import { useRoundCountdown } from '../hooks/useRoundCountdown.js';
import { useRoomSeat } from '../hooks/useRoomSeat.js';
import { joinPuzzleRoomHttp } from '../features/puzzle/services/puzzle.service.js';
import { LeaderboardSheet } from '../features/leaderboard/components/LeaderboardSheet.jsx';
import { WinnerCelebration } from '../features/promo/components/WinnerCelebration.jsx';
import { GameWinnerLockedModal } from '../features/promo/components/GameWinnerLockedModal.jsx';
import { PromoModal } from '../features/promo/components/PromoModal.jsx';
import { assetUrl } from '../services/api.js';
import { overallPercent } from '../utils/puzzle.js';

const CONNECTIONS = {
  online: { label: 'En vivo', dot: 'bg-success', text: 'text-success', title: 'Conectado en tiempo real' },
  connecting: { label: 'Conectando…', dot: 'bg-gold-400 animate-pulse', text: 'text-gold-300', title: 'Abriendo conexión en vivo' },
  polling: { label: 'Sincronía lenta', dot: 'bg-gold-400', text: 'text-gold-300', title: 'Conexión de respaldo activa; tu avance se guarda igual' },
  reconnecting: { label: 'Reconectando…', dot: 'bg-gold-400 animate-pulse', text: 'text-gold-300', title: 'Retomando la conexión en vivo' },
  offline: { label: 'Sin conexión', dot: 'bg-danger', text: 'text-danger', title: 'Sin conexión con el servidor' },
  unauthorized: { label: 'Sesión vencida', dot: 'bg-danger', text: 'text-danger', title: 'Tu sesión ya no es válida' },
};

function ConnectionPill({ connection }) {
  const meta = CONNECTIONS[connection] || CONNECTIONS.connecting;
  return (
    <span
      title={meta.title}
      className="inline-flex items-center gap-1.5 rounded-full border border-cream-50/8 bg-ink-950/50 px-2.5 py-1.5 text-[10px] font-semibold"
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dot}`} aria-hidden="true" />
      <span className={meta.text}>{meta.label}</span>
    </span>
  );
}

export default function PlayPage() {
  const navigate = useNavigate();
  const { token, session, status, error, logout, retry, updateSession } = usePlayer();

  const playerId = session?.player?.id || null;
  const initialWinnerId = session?.game?.winner?.playerId || null;
  const initialIsWinner = Boolean(playerId && initialWinnerId && initialWinnerId === playerId);

  const { leaderboard, connection, notice, clearNotice, resetCount, sendSnap } = usePlayerGame({
    token,
    initialSession: session,
    updateSession,
    onUnauthorized: logout,
  });

  const [overlay, setOverlay] = useState(() => {
    if (initialIsWinner) return 'promo';
    if (initialWinnerId) return 'game_locked';
    return null;
  });
  const [toast, setToast] = useState(null);
  const [muted, setMuted] = useState(false);

  const seenWinnerRef = useRef(initialWinnerId);
  const previousResetRef = useRef(resetCount);
  const toastTimerRef = useRef(0);
  const round = useRoundCountdown(session?.game?.round);

  const handleSeatSession = useCallback(
    (freshSession) => {
      if (freshSession) updateSession(freshSession);
    },
    [updateSession],
  );

  const seatGate = useRoomSeat({
    token,
    game: session?.game,
    resetCount,
    joinRequest: joinPuzzleRoomHttp,
    onSessionUpdate: handleSeatSession,
    onUnauthorized: logout,
  });

  const showToast = useCallback((type, text) => {
    window.clearTimeout(toastTimerRef.current);
    setToast({ type, text });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  // Sesión cerrada (logout o token inválido) -> volver a la invitación.
  useEffect(() => {
    if (status === 'idle') navigate('/', { replace: true });
  }, [status, navigate]);

  // Aviso cuando el anfitrión reinicia la partida.
  useEffect(() => {
    if (resetCount === previousResetRef.current) return;
    previousResetRef.current = resetCount;
    setOverlay(null);
    showToast('info', 'El anfitrión reinició la partida. ¡A jugar de nuevo!');
  }, [resetCount, showToast]);

  // Avisos enviados por el servidor (límite de acciones, partida no lista, etc.).
  useEffect(() => {
    if (!notice) return;
    showToast('error', notice);
    clearNotice();
  }, [notice, clearNotice, showToast]);

  // Detecta un nuevo ganador por WebSocket/REST: celebra si soy yo, bloquea a los demás.
  const winnerId = session?.game?.winner?.playerId || null;
  useEffect(() => {
    if (!winnerId) {
      seenWinnerRef.current = null;
      return;
    }
    if (seenWinnerRef.current === winnerId) return;
    seenWinnerRef.current = winnerId;
    if (winnerId === playerId) {
      setOverlay('celebrate');
    } else {
      setOverlay('game_locked');
    }
  }, [winnerId, playerId]);

  // Si un reinicio llega por sincronización (sin evento game_reset), cierra overlays de premio.
  const hasWinner = Boolean(session?.game?.winner);
  useEffect(() => {
    if (!hasWinner && (overlay === 'celebrate' || overlay === 'promo' || overlay === 'game_locked')) {
      setOverlay(null);
    }
  }, [hasWinner, overlay]);

  // Precarga silenciosa de las obras del recorrido mientras los invitados esperan en el lobby.
  const puzzleUrlsKey = (session?.game?.puzzles || [])
    .map((p) => p.imageUrl)
    .filter(Boolean)
    .join('|');
  useEffect(() => {
    if (!puzzleUrlsKey) return;
    const urls = puzzleUrlsKey.split('|');
    const imgs = urls.map((url) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = assetUrl(url);
      return img;
    });
    return () => {
      imgs.length = 0;
    };
  }, [puzzleUrlsKey]);

  if (status === 'error') {
    return (
      <ErrorState
        title="No pudimos recuperar tu obra"
        message={error?.message || 'Revisa tu conexión e inténtalo otra vez.'}
        onRetry={retry}
      >
        <button type="button" onClick={logout} className="btn-ghost w-full">
          Volver al inicio
        </button>
      </ErrorState>
    );
  }

  if (!session) {
    return <LoadingScreen label="Recuperando tu obra…" />;
  }

  const { game, player, progress } = session;

  if (!game?.isReady || !game.puzzles?.length) {
    return (
      <div className="museum-bg museum-grid relative flex min-h-[100dvh] items-center justify-center px-4 py-8">
        <EmptyState
          icon={Frame}
          title="La galería se está reacomodando"
          description="El anfitrión está ajustando las obras de la noche. En cuanto estén listas, tu tablero se actualizará automáticamente."
          action={
            <Link to="/" className="btn-secondary">
              Volver al inicio
            </Link>
          }
          className="w-full max-w-md"
        />
      </div>
    );
  }

  const target = game.targetPuzzles;
  const placedPieces = Array.isArray(progress?.placedPieces) ? progress.placedPieces : [];
  const puzzleIndex = Number(progress?.puzzleIndex || 0);
  const finished = target > 0 && puzzleIndex >= target;
  const isWinner = Boolean(game.winner && game.winner.playerId === playerId);
  const currentPuzzle = finished ? null : game.puzzles[puzzleIndex] || null;

  if (!finished && !currentPuzzle) {
    return (
      <div className="museum-bg relative flex min-h-[100dvh] items-center justify-center px-4">
        <EmptyState
          icon={Frame}
          title="Esta obra aún no está colgada"
          description="Actualiza la página o espera unos segundos: el anfitrión está ajustando la galería."
          action={
            <button type="button" onClick={() => window.location.reload()} className="btn-secondary">
              Recargar
            </button>
          }
          className="w-full max-w-md"
        />
      </div>
    );
  }

  const piecesInCurrent = currentPuzzle
    ? Math.min(placedPieces.length, currentPuzzle.pieceCount)
    : 0;
  const percent = finished
    ? 100
    : overallPercent(puzzleIndex, piecesInCurrent, currentPuzzle?.pieceCount || 0, target);
  const rank = leaderboard?.you?.rank || session.leaderboard?.you?.rank || null;
  const snapshot = leaderboard || session.leaderboard || { top: [], you: null, totalPlayers: 0 };
  const leader = game.winner || snapshot.top?.[0] || null;
  const eventName = game.branding?.eventName || 'La Noche del Museo';
  const eventSubtitle = game.branding?.eventSubtitle || '';
  const locked = finished || connection === 'offline' || connection === 'unauthorized';

  let leadText = 'Sé el primero en terminar';
  if (leader) {
    if (leader.playerId === playerId && !finished) leadText = 'Lideras la carrera';
    else if (leader.playerId === playerId) leadText = 'Ganador de la noche';
    else leadText = `Lidera: ${leader.displayName}`;
  }
  if (finished && !isWinner && game.winner) leadText = `Ganador: ${game.winner.displayName}`;

  const hudTitle = finished
    ? isWinner
      ? '¡Obra maestra!'
      : 'Recorrido completado'
    : currentPuzzle.title;
  const subline = finished
    ? `Completaste ${target === 1 ? 'el rompecabezas' : `los ${target} rompecabezas`}`
    : `Rompecabezas ${puzzleIndex + 1} de ${target} · ${piecesInCurrent}/${currentPuzzle.pieceCount} piezas`;

  const isWaiting = !finished && !game.winner && (round.status === 'waiting' || round.status === 'countdown');
  const onlineList = (snapshot?.top || []).filter((entry) => entry.online !== false);
  const onlineCount = snapshot?.onlineCount ?? onlineList.length;

  return (
    <div className="museum-bg relative flex h-[100dvh] w-full flex-col overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[90%] max-w-2xl -translate-x-1/2 rounded-full bg-gold-500/10 blur-3xl"
      />

      <header className="safe-top relative z-20 flex shrink-0 items-center justify-between gap-2 px-3 pb-1 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <Link
            to="/"
            aria-label="Volver al menú principal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold-400/25 bg-ink-950/60 text-gold-200 transition hover:border-gold-300/60"
          >
            <ArrowLeft size={15} aria-hidden="true" />
          </Link>
          <BrandMark logoUrl={game.branding?.logoUrl} name={eventName} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-display text-[15px] font-semibold leading-tight text-cream-50 sm:text-lg">
              {eventName}
            </p>
            <p className="truncate text-[9px] font-semibold uppercase tracking-[0.16em] text-gold-400">
              <span className="sm:hidden">
                {finished ? 'Completado' : `Obra ${puzzleIndex + 1}/${target}`}
                {rank ? ` · #${rank}` : ''} · {percent}%
              </span>
              <span className="hidden sm:inline">
                {eventSubtitle || 'Hotel Jardines del Lago'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <ConnectionPill connection={connection} />
          <button
            type="button"
            onClick={() => setMuted((prev) => !prev)}
            aria-label={muted ? 'Activar sonidos de galería' : 'Silenciar sonidos'}
            aria-pressed={muted}
            className="btn-secondary !min-h-[34px] !px-2.5 !py-1 !text-[11px] sm:!min-h-[38px] sm:!px-2.5 sm:!py-1.5 sm:!text-xs"
          >
            {muted ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => setOverlay('leaderboard')}
            className="btn-secondary !min-h-[34px] !gap-1.5 !px-2.5 !py-1 !text-[11px] sm:!min-h-[38px] sm:!px-3 sm:!py-1.5 sm:!text-xs"
            aria-label="Abrir tabla de posiciones en vivo"
          >
            <Trophy size={14} aria-hidden="true" />
            Ranking
          </button>
        </div>
      </header>

      {/* HUD compacto en móvil (oculto en sala de espera o sin cupo) y completo en escritorio */}
      {!isWaiting && !seatGate.blocked ? (
        <section aria-label="Progreso del recorrido" className="relative z-10 shrink-0 px-3 pb-1 pt-0.5 sm:px-6 sm:pb-1.5 sm:pt-1">
          <div className="mx-auto w-full max-w-3xl">
            <div className="hidden items-end justify-between gap-3 sm:flex">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-400">
                  {finished ? 'Recorrido completado' : `Obra ${puzzleIndex + 1} de ${target}`}
                </p>
                <h1 className="truncate font-display text-[clamp(1.3rem,4.6vw,2rem)] font-semibold leading-tight text-cream-50">
                  {hudTitle}
                </h1>
              </div>
              <div className="flex shrink-0 items-end gap-3.5 text-right">
                {rank ? (
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-cream-400">Puesto</p>
                    <p className="font-sans text-xl font-extrabold leading-none text-cream-100 tabular-nums">
                      #{rank}
                    </p>
                  </div>
                ) : null}
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-cream-400">Avance</p>
                  <p className="font-sans text-xl font-extrabold leading-none text-gold-300 tabular-nums">
                    {percent}%
                  </p>
                </div>
              </div>
            </div>

            <ProgressBar value={percent} className="h-1.5 sm:mt-2 sm:h-2" label="Progreso total del recorrido" />

            <div className="mt-1 hidden items-center justify-between gap-3 text-[11px] text-cream-400 sm:flex">
              <p className="min-w-0 truncate">{subline}</p>
              <p className="min-w-0 shrink truncate text-right font-medium text-cream-300">{leadText}</p>
            </div>
          </div>
        </section>
      ) : null}

      {game.winner && !isWinner && !finished ? (
        <div className="relative z-10 mx-auto mb-1 flex w-[calc(100%-2rem)] max-w-3xl shrink-0 items-center justify-center gap-2 rounded-full border border-gold-400/25 bg-gold-500/10 px-3.5 py-1.5 text-center text-[11px] font-medium text-gold-100">
          <Crown size={13} className="shrink-0 text-gold-300" aria-hidden="true" />
          <span className="truncate">
            <strong className="font-bold">{game.winner.displayName}</strong> ya ganó la partida. Tablero bloqueado hasta la próxima ronda.
          </span>
        </div>
      ) : null}

      {seatGate.blocked ? (
        <RoomSeatGate
          mode={seatGate.mode}
          roomName="Rompecabezas"
          hotelName={eventSubtitle || 'Hotel Jardines del Lago'}
          seatsUsed={seatGate.seatsUsed}
          maxPlayers={seatGate.maxPlayers}
          spotAvailableNow={seatGate.spotAvailableNow}
          joining={seatGate.joining}
          onJoin={seatGate.attemptJoin}
        />
      ) : finished ? (
        <FinishedPanel
          isWinner={isWinner}
          playerName={player.displayName}
          winnerName={game.winner?.displayName || ''}
          targetPuzzles={target}
          onDiscover={() => setOverlay('promo')}
          onOpenLeaderboard={() => setOverlay('leaderboard')}
        />
      ) : isWaiting ? (
        <WaitingLobby
          playerName={player.displayName}
          hotelName={eventSubtitle || 'Hotel Jardines del Lago'}
          targetPuzzles={target}
          onlinePlayers={onlineList}
          onlineCount={onlineCount}
          maxPlayers={game.maxPlayers}
          seatsUsed={game.seatsUsed}
          selfPlayerId={playerId}
        />
      ) : (
        <PuzzleBoard
          puzzle={currentPuzzle}
          puzzleIndex={puzzleIndex}
          placedPieces={placedPieces}
          onSnap={sendSnap}
          locked={locked || Boolean(game.winner && !isWinner) || round.status !== 'playing'}
          muted={muted}
          hotelName={eventSubtitle || 'Hotel Jardines del Lago'}
        />
      )}

      <CountdownOverlay
        open={!seatGate.blocked && round.status === 'countdown'}
        secondsLeft={round.secondsLeft}
        targetPuzzles={target}
        variant="mobile"
      />

      {connection === 'offline' || connection === 'unauthorized' ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-[36%] z-30 flex justify-center px-4">
          <span className="flex items-center gap-2 rounded-full border border-danger/35 bg-ink-950/90 px-4 py-2 text-xs font-semibold text-cream-100 shadow-lg backdrop-blur">
            {connection === 'offline' ? <WifiOff size={14} className="text-danger" aria-hidden="true" /> : <Wifi size={14} className="text-danger" aria-hidden="true" />}
            {connection === 'offline'
              ? 'Sin conexión. Reintentando automáticamente…'
              : 'Tu sesión venció. Volviendo al inicio…'}
          </span>
        </div>
      ) : null}

      <WinnerCelebration
        open={overlay === 'celebrate'}
        displayName={player.displayName}
        targetPuzzles={target}
        onContinue={() => setOverlay('promo')}
      />

      <GameWinnerLockedModal
        open={overlay === 'game_locked' && Boolean(game.winner && !isWinner)}
        winnerName={game.winner?.displayName || ''}
        targetPuzzles={target}
        onOpenLeaderboard={() => setOverlay('leaderboard')}
        onOpenPromo={() => setOverlay('promo')}
      />

      <PromoModal
        open={overlay === 'promo'}
        onClose={() => setOverlay(game.winner && !isWinner ? 'game_locked' : null)}
        promo={game.promo}
        playerId={playerId}
        exploreLabel={isWinner ? 'Volver a mi tablero' : 'Volver al aviso'}
      />

      <LeaderboardSheet
        open={overlay === 'leaderboard'}
        onClose={() => setOverlay(game.winner && !isWinner ? 'game_locked' : null)}
        snapshot={snapshot}
        targetPuzzles={target}
        playerId={playerId}
      />

      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[95] mx-auto w-[calc(100%-2rem)] max-w-md animate-toast-in">
          <div className="pointer-events-auto">
            <InlineNotice type={toast.type} onClose={() => setToast(null)} className="shadow-2xl backdrop-blur-md">
              {toast.text}
            </InlineNotice>
          </div>
        </div>
      ) : null}
    </div>
  );
}
