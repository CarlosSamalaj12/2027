import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Award, Crown, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { BrandMark } from '../components/BrandMark.jsx';
import { LoadingScreen } from '../components/LoadingScreen.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { ProgressBar } from '../components/ProgressBar.jsx';
import { InlineNotice } from '../components/InlineNotice.jsx';
import { CountdownOverlay } from '../components/CountdownOverlay.jsx';
import { RoomSeatGate } from '../components/RoomSeatGate.jsx';
import { Confetti } from '../components/Confetti.jsx';
import { Modal } from '../components/Modal.jsx';
import { useRoundCountdown } from '../hooks/useRoundCountdown.js';
import { useRoomSeat } from '../hooks/useRoomSeat.js';
import { assetUrl } from '../services/api.js';
import { usePlayer } from '../store/PlayerContext.jsx';
import { useMemoryGame } from '../features/memory/hooks/useMemoryGame.js';
import { joinMemoryRoomHttp } from '../features/memory/services/memory.service.js';
import { MemoryBoard } from '../features/memory/components/MemoryBoard.jsx';
import { WaitingLobby } from '../features/puzzle/components/WaitingLobby.jsx';
import { LeaderboardSheet } from '../features/leaderboard/components/LeaderboardSheet.jsx';
import { GameWinnerLockedModal } from '../features/promo/components/GameWinnerLockedModal.jsx';
import { PromoModal } from '../features/promo/components/PromoModal.jsx';
import { formatTimer } from '../features/memory/utils/memoryDeck.js';

export default function MemoryPage() {
  const navigate = useNavigate();
  const { token, status: playerStatus, logout } = usePlayer();
  const { session, leaderboard, status, connection, error, resetCount, submitMove, applyJoinedSession } = useMemoryGame({
    token,
    onUnauthorized: logout,
  });

  const round = useRoundCountdown(session?.game?.round);

  const [overlay, setOverlay] = useState(null);
  const [summary, setSummary] = useState(null);
  const [toast, setToast] = useState(null);
  const [practiceMode, setPracticeMode] = useState(false);
  const [practiceDifficulty, setPracticeDifficulty] = useState('medium');
  const [practiceSeed, setPracticeSeed] = useState('practica-1');

  const seatGate = useRoomSeat({
    token,
    game: session?.game,
    resetCount,
    joinRequest: joinMemoryRoomHttp,
    onSessionUpdate: applyJoinedSession,
    onUnauthorized: logout,
    disabled: practiceMode,
  });

  const seenWinnerRef = useRef(null);
  const prevResetRef = useRef(resetCount);
  const toastTimerRef = useRef(0);

  const showToast = useCallback((type, text) => {
    window.clearTimeout(toastTimerRef.current);
    setToast({ type, text });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    if (playerStatus === 'idle') navigate('/', { replace: true });
  }, [playerStatus, navigate]);

  useEffect(() => {
    if (resetCount === prevResetRef.current) return;
    prevResetRef.current = resetCount;
    setOverlay(null);
    setSummary(null);
    setPracticeMode(false);
    showToast('info', 'El anfitrión reinició la sala de Memoria.');
  }, [resetCount, showToast]);

  const playerId = session?.player?.id || null;
  const winnerId = session?.game?.winner?.playerId || null;
  const isWinner = Boolean(playerId && winnerId && playerId === winnerId);

  useEffect(() => {
    if (!winnerId) {
      seenWinnerRef.current = null;
      return;
    }
    if (seenWinnerRef.current === winnerId) return;
    seenWinnerRef.current = winnerId;
    if (winnerId === playerId) {
      setOverlay('win_summary');
    } else {
      setOverlay('game_locked');
    }
  }, [winnerId, playerId]);

  // Precarga silenciosa de las fotos de tarjetas durante la sala de espera para evitar picos al iniciar.
  const cardUrlsKey = (session?.game?.cards || []).map((c) => c.imageUrl).filter(Boolean).join('|');
  useEffect(() => {
    if (!cardUrlsKey) return;
    const urls = cardUrlsKey.split('|');
    const imgs = urls.map((url) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = assetUrl(url);
      return img;
    });
    return () => {
      imgs.length = 0;
    };
  }, [cardUrlsKey]);

  if (playerStatus === 'loading' || (status === 'loading' && !session)) {
    return <LoadingScreen label="Preparando la sala de Memoria…" />;
  }

  if (status === 'error' && !session) {
    return (
      <ErrorState
        title="No pudimos conectar con la sala de Memoria"
        message={error?.message || 'Revisa tu conexión e inténtalo otra vez.'}
        onRetry={() => window.location.reload()}
      />
    );
  }

  if (!session) return null;

  const { player, progress, game } = session;
  const eventName = game.branding?.eventName || 'La Noche del Museo';
  const eventSubtitle = game.branding?.eventSubtitle || 'Hotel Jardines del Lago';
  const snapshot = leaderboard || session.leaderboard || { top: [], totalPlayers: 0, onlineCount: 0 };
  const onlineList = (snapshot.top || []).filter((entry) => entry.online !== false);
  const onlineCount = snapshot.onlineCount ?? onlineList.length;

  const matchedPairs = Array.isArray(progress?.matchedPairs) ? progress.matchedPairs : [];
  const totalPairs = game.totalPairs || 8;
  const percent = totalPairs > 0 ? Math.min(100, Math.round((matchedPairs.length / totalPairs) * 100)) : 0;
  const finished = matchedPairs.length >= totalPairs;
  const isWaiting = !practiceMode && !finished && !game.winner && (round.status === 'waiting' || round.status === 'countdown');

  const activeDifficulty = practiceMode ? practiceDifficulty : game.difficulty;
  const activeCols = practiceMode ? (practiceDifficulty === 'hard' ? 6 : 4) : game.cols;
  const activePairs = practiceMode
    ? practiceDifficulty === 'easy'
      ? 6
      : practiceDifficulty === 'hard'
        ? 12
        : 8
    : totalPairs;

  const startPracticeAgain = () => {
    setPracticeMode(true);
    setPracticeDifficulty(game.difficulty || 'medium');
    setPracticeSeed(`practica-${Date.now()}`);
    setOverlay(null);
    setSummary(null);
  };

  return (
    <div className="museum-bg relative flex h-[100dvh] w-full flex-col overflow-hidden">
      <Confetti active={overlay === 'win_summary' && isWinner} duration={5500} className="z-[120]" />

      {/* Encabezado compacto */}
      <header className="safe-top relative z-20 flex shrink-0 items-center justify-between gap-2 px-3 pb-1 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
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
              Memoria · {game.difficultyLabel}
            </p>
            <p className="truncate text-[9px] font-semibold uppercase tracking-[0.16em] text-gold-400">
              {eventSubtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cream-50/10 bg-ink-950/55 px-2.5 py-1 text-[10px] font-semibold text-cream-200">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connection === 'online' ? 'bg-success' : 'bg-gold-400'
              }`}
              aria-hidden="true"
            />
            {connection === 'online' ? 'En vivo' : 'Sincro'}
          </span>
          <button
            type="button"
            onClick={() => setOverlay('leaderboard')}
            className="btn-secondary !min-h-[34px] !gap-1.5 !px-2.5 !py-1 !text-[11px] sm:!min-h-[38px] sm:!px-3 sm:!text-xs"
          >
            <Trophy size={14} aria-hidden="true" />
            Ranking
          </button>
        </div>
      </header>

      {!isWaiting && !seatGate.blocked ? (
        <div className="relative z-10 mx-auto w-full max-w-4xl shrink-0 px-3 pb-1 sm:px-5">
          <ProgressBar value={percent} className="h-1.5" label="Progreso de parejas encontradas" />
        </div>
      ) : null}

      {seatGate.blocked ? (
        <RoomSeatGate
          mode={seatGate.mode}
          roomName="Memoria"
          hotelName={eventSubtitle}
          seatsUsed={seatGate.seatsUsed}
          maxPlayers={seatGate.maxPlayers}
          spotAvailableNow={seatGate.spotAvailableNow}
          joining={seatGate.joining}
          onJoin={seatGate.attemptJoin}
        />
      ) : isWaiting ? (
        <WaitingLobby
          playerName={player.displayName}
          hotelName={eventSubtitle}
          targetPuzzles={0}
          onlinePlayers={onlineList}
          onlineCount={onlineCount}
          maxPlayers={game.maxPlayers}
          seatsUsed={game.seatsUsed}
          selfPlayerId={playerId}
        />
      ) : (
        <MemoryBoard
          difficulty={activeDifficulty}
          totalPairs={activePairs}
          cols={activeCols}
          deckSeed={practiceMode ? practiceSeed : `${game.deckSeed}-r${game.revision}`}
          customCards={game.cards || []}
          serverMatchedPairs={practiceMode ? [] : matchedPairs}
          serverMoves={practiceMode ? 0 : progress?.moves || 0}
          serverElapsedMs={practiceMode ? 0 : progress?.elapsedMs || 0}
          locked={!practiceMode && (Boolean(game.winner && !isWinner) || round.status !== 'playing')}
          practiceMode={practiceMode}
          onPracticeDifficultyChange={(nextDiff) => {
            setPracticeDifficulty(nextDiff);
            setPracticeSeed(`practica-${Date.now()}`);
          }}
          onPracticeReset={() => setPracticeSeed(`practica-${Date.now()}`)}
          onMove={practiceMode ? null : submitMove}
          onComplete={(stats) => {
            setSummary(stats);
            setOverlay('win_summary');
          }}
        />
      )}

      <CountdownOverlay
        open={!practiceMode && !seatGate.blocked && round.status === 'countdown'}
        secondsLeft={round.secondsLeft}
        targetPuzzles={0}
        variant="mobile"
      />

      {/* Modal de victoria / resumen con tiempo, movimientos y mejor marca */}
      <Modal
        open={overlay === 'win_summary'}
        onClose={() => setOverlay(null)}
        labelledBy="memory-win-title"
        className="glass-panel max-w-md rounded-[28px] p-6 text-center sm:p-7"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-gold-300/60 bg-gradient-to-br from-gold-200 to-gold-500 text-ink-900 shadow-[0_0_36px_rgba(226,190,118,0.45)]">
          <Crown size={30} aria-hidden="true" />
        </div>

        <p className="eyebrow mt-4">{isWinner && !practiceMode ? '¡Ganador de la sala!' : '¡Tablero completado!'}</p>
        <h2 id="memory-win-title" className="mt-1 font-display text-[2.2rem] font-semibold leading-none text-cream-50">
          {isWinner && !practiceMode ? (
            <>
              ¡Victoria, <span className="text-gold-gradient italic">{player.displayName}</span>!
            </>
          ) : (
            <>
              ¡Excelente <span className="text-gold-gradient italic">memoria</span>!
            </>
          )}
        </h2>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-gold-400/25 bg-ink-950/60 p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cream-400">Tiempo</p>
            <p className="mt-1 font-sans text-2xl font-extrabold text-gold-200 tabular-nums">
              {formatTimer(summary?.elapsedMs ?? progress?.elapsedMs ?? 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-gold-400/25 bg-ink-950/60 p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cream-400">Movimientos</p>
            <p className="mt-1 font-sans text-2xl font-extrabold text-cream-50 tabular-nums">
              {summary?.moves ?? progress?.moves ?? 0}
            </p>
          </div>
        </div>

        {summary?.bestRecord ? (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gold-400/35 bg-gold-500/15 px-3 py-1 text-xs font-semibold text-gold-200">
            <Award size={14} aria-hidden="true" />
            {summary.isNewBest ? '¡Nueva mejor marca personal!' : 'Mejor marca:'}{' '}
            {formatTimer(summary.bestRecord.elapsedMs)} · {summary.bestRecord.moves} mov.
          </p>
        ) : null}

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={startPracticeAgain}
            className="btn-primary flex-1 !min-h-[46px] !text-sm"
          >
            <RotateCcw size={15} aria-hidden="true" />
            Jugar de nuevo
          </button>
          <button
            type="button"
            onClick={() => setOverlay('promo')}
            className="btn-secondary flex-1 !min-h-[46px] !text-sm"
          >
            <Sparkles size={15} aria-hidden="true" />
            Beneficios
          </button>
        </div>
      </Modal>

      <GameWinnerLockedModal
        open={!practiceMode && overlay === 'game_locked' && Boolean(game.winner && !isWinner)}
        winnerName={game.winner?.displayName || ''}
        targetPuzzles={1}
        subtitle="Encontró todas las parejas primero."
        onOpenLeaderboard={() => setOverlay('leaderboard')}
        onOpenPromo={() => setOverlay('promo')}
      />

      <PromoModal
        open={overlay === 'promo'}
        onClose={() => setOverlay(game.winner && !isWinner && !practiceMode ? 'game_locked' : null)}
        promo={game.promo}
        playerId={playerId}
        exploreLabel="Volver"
      />

      <LeaderboardSheet
        open={overlay === 'leaderboard'}
        onClose={() => setOverlay(game.winner && !isWinner && !practiceMode ? 'game_locked' : null)}
        snapshot={snapshot}
        targetPuzzles={totalPairs}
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
