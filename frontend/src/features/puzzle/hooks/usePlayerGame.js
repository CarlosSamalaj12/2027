import { useCallback, useEffect, useRef, useState } from 'react';
import { buildWebSocketUrl } from '../../../services/api.js';
import { fetchMe } from '../../onboarding/services/player.service.js';
import { fetchLeaderboard } from '../../leaderboard/services/leaderboard.service.js';
import { sendSnapHttp } from '../services/puzzle.service.js';

function emptySnapResult(reason, extra = {}) {
  return {
    ok: false,
    reason,
    progress: null,
    puzzleCompleted: false,
    gameCompleted: false,
    newWinner: false,
    winner: null,
    ...extra,
  };
}

function snapshotFromTick(message) {
  return {
    top: message.top || [],
    you: message.you || null,
    totalPlayers: message.totalPlayers || 0,
    onlineCount: message.onlineCount ?? message.totalPlayers ?? 0,
    registeredCount: message.registeredCount ?? message.totalPlayers ?? 0,
    finishedCount: message.finishedCount || 0,
    winner: message.winner || null,
    revision: message.revision,
    generatedAt: message.generatedAt,
  };
}

/**
 * Conexión en vivo del invitado:
 * - WebSocket autenticado con token (eventos ligeros, ticks ~600 ms).
 * - Fallback HTTP + sondeo si el socket se cae o la red del hotel lo bloquea.
 * - Reconciliación de progreso y reconexión automática con backoff.
 */
export function usePlayerGame({ token, initialSession, updateSession, onUnauthorized, pollMs = 3000 }) {
  const [leaderboard, setLeaderboard] = useState(initialSession?.leaderboard || null);
  const [connection, setConnection] = useState('connecting');
  const [notice, setNotice] = useState(null);
  const [resetCount, setResetCount] = useState(0);

  const wsRef = useRef(null);
  const pendingRef = useRef(new Map());
  const reqSeqRef = useRef(0);
  const httpChainRef = useRef(Promise.resolve());
  const everConnectedRef = useRef(false);
  const pollRef = useRef(null);

  const applyLeaderboard = useCallback((incoming) => {
    if (!incoming) return;
    setLeaderboard((previous) => {
      if (!previous) return incoming;
      if (
        typeof incoming.revision === 'number' &&
        typeof previous.revision === 'number' &&
        incoming.revision < previous.revision
      ) {
        return previous;
      }
      if (incoming.revision === previous.revision && previous.generatedAt && incoming.generatedAt) {
        const oldTime = Date.parse(previous.generatedAt);
        const newTime = Date.parse(incoming.generatedAt);
        if (Number.isFinite(oldTime) && Number.isFinite(newTime) && newTime < oldTime) {
          return previous;
        }
      }
      return { ...previous, ...incoming };
    });
  }, []);

  const applyAck = useCallback(
    (result) => {
      if (!result) return;
      applyLeaderboard(result.leaderboard || null);
      updateSession((previous) => {
        if (!previous) return previous;
        const current = previous.progress || { puzzleIndex: 0, placedPieces: [], updatedAt: null };
        let nextProgress = current;

        if (result.progress) {
          const incomingIndex = Number(result.progress.puzzleIndex) || 0;
          const currentIndex = Number(current.puzzleIndex) || 0;
          const incomingPlaced = Array.isArray(result.progress.placedPieces)
            ? result.progress.placedPieces
            : [];
          const currentPlaced = Array.isArray(current.placedPieces) ? current.placedPieces : [];
          const notOlder =
            incomingIndex > currentIndex ||
            (incomingIndex === currentIndex && incomingPlaced.length >= currentPlaced.length);
          if (notOlder) {
            nextProgress = {
              puzzleIndex: incomingIndex,
              placedPieces: incomingPlaced,
              updatedAt: result.progress.updatedAt || new Date().toISOString(),
            };
          }
        }

        const winner = result.winner || previous.game?.winner || null;
        const nextGame = winner ? { ...previous.game, winner } : previous.game;
        return { ...previous, progress: nextProgress, game: nextGame };
      });
    },
    [applyLeaderboard, updateSession],
  );

  const resolveAllPending = useCallback((reason) => {
    for (const pending of pendingRef.current.values()) {
      window.clearTimeout(pending.timer);
      pending.resolve(emptySnapResult(reason));
    }
    pendingRef.current.clear();
  }, []);

  const sendSnap = useCallback(
    (puzzleIndex, pieceIndex) => {
      const socket = wsRef.current;
      if (socket && socket.readyState === WebSocket.OPEN) {
        reqSeqRef.current += 1;
        const reqId = `w${reqSeqRef.current}`;
        return new Promise((resolve) => {
          const timer = window.setTimeout(() => {
            pendingRef.current.delete(reqId);
            pollRef.current?.();
            resolve(emptySnapResult('timeout'));
          }, 6000);
          pendingRef.current.set(reqId, { resolve, timer });
          try {
            socket.send(JSON.stringify({ type: 'snap', puzzleIndex, pieceIndex, reqId }));
          } catch {
            window.clearTimeout(timer);
            pendingRef.current.delete(reqId);
            resolve(emptySnapResult('send_failed'));
          }
        });
      }

      // Sin WebSocket: las peticiones HTTP se encadenan para conservar el orden.
      reqSeqRef.current += 1;
      const reqId = `h${reqSeqRef.current}`;
      const run = async () => {
        try {
          const result = await sendSnapHttp(token, { puzzleIndex, pieceIndex, reqId });
          applyAck(result);
          return result;
        } catch (error) {
          if (error?.status === 401) {
            setConnection('unauthorized');
            onUnauthorized?.();
          } else {
            pollRef.current?.();
          }
          return emptySnapResult(error?.code || 'network_error', { message: error?.message });
        }
      };
      httpChainRef.current = httpChainRef.current.then(run, run);
      return httpChainRef.current;
    },
    [token, applyAck, onUnauthorized],
  );

  useEffect(() => {
    if (!token) return undefined;

    let disposed = false;
    let socket = null;
    let attempts = 0;
    let reconnectTimer = null;
    let pollTimer = null;

    const stopPolling = () => {
      if (!pollTimer) return;
      window.clearInterval(pollTimer);
      pollTimer = null;
    };

    const refreshViaHttp = async () => {
      try {
        const [freshSession, freshLeaderboard] = await Promise.all([
          fetchMe(token),
          fetchLeaderboard({ limit: 10, token }),
        ]);
        if (disposed) return;

        updateSession((previous) => {
          if (!previous) return freshSession;
          // Un reset cambia la revisión: la sesión nueva manda por completo.
          if (freshSession.game?.revision !== previous.game?.revision) return freshSession;
          // Misma revisión: nunca retroceder piezas si una respuesta antigua llega tarde.
          const current = previous.progress || { puzzleIndex: 0, placedPieces: [] };
          const incoming = freshSession.progress || { puzzleIndex: 0, placedPieces: [] };
          const incomingIsOlder =
            incoming.puzzleIndex < current.puzzleIndex ||
            (incoming.puzzleIndex === current.puzzleIndex &&
              incoming.placedPieces.length < current.placedPieces.length);
          return { ...freshSession, progress: incomingIsOlder ? current : incoming };
        });

        applyLeaderboard({
          top: freshLeaderboard.top || [],
          you: freshLeaderboard.you || null,
          totalPlayers: freshLeaderboard.totalPlayers || 0,
          onlineCount: freshLeaderboard.onlineCount ?? freshLeaderboard.totalPlayers ?? 0,
          registeredCount: freshLeaderboard.registeredCount ?? freshLeaderboard.totalPlayers ?? 0,
          finishedCount: freshLeaderboard.finishedCount || 0,
          winner: freshLeaderboard.winner || null,
          revision: freshLeaderboard.revision,
          generatedAt: freshLeaderboard.generatedAt,
        });

        if (!disposed && wsRef.current?.readyState !== WebSocket.OPEN) {
          setConnection((previous) =>
            previous === 'unauthorized' ? previous : previous === 'online' ? previous : 'polling',
          );
        }
      } catch (error) {
        if (disposed) return;
        if (error?.status === 401) {
          setConnection('unauthorized');
          if (wsRef.current) {
            try {
              wsRef.current.close();
            } catch {
              // Sin efecto.
            }
          }
          onUnauthorized?.();
        }
      }
    };
    pollRef.current = refreshViaHttp;

    const startPolling = () => {
      if (pollTimer) return;
      pollTimer = window.setInterval(refreshViaHttp, pollMs);
    };

    const handleMessage = (event) => {
      if (disposed) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }

      switch (message.type) {
        case 'session': {
          resolveAllPending('reconnected');
          const { type, ...freshSession } = message;
          void type;
          updateSession((previous) => {
            if (!previous) return freshSession;
            if (freshSession.game?.revision !== previous.game?.revision) return freshSession;
            return freshSession;
          });
          applyLeaderboard(freshSession.leaderboard || null);
          break;
        }
        case 'leaderboard_tick':
          applyLeaderboard(snapshotFromTick(message));
          break;
        case 'snap_ack': {
          applyAck(message);
          const pending = pendingRef.current.get(String(message.reqId));
          if (pending) {
            window.clearTimeout(pending.timer);
            pendingRef.current.delete(String(message.reqId));
            pending.resolve(message);
          }
          if (message.ok === false && message.reason === 'not_ready' && message.message) {
            setNotice(message.message);
          }
          break;
        }
        case 'game_over':
          updateSession((previous) =>
            previous ? { ...previous, game: { ...previous.game, winner: message.winner } } : previous,
          );
          setLeaderboard((previous) => (previous ? { ...previous, winner: message.winner } : previous));
          break;
        case 'game_reset': {
          resolveAllPending('reset');
          updateSession((previous) =>
            previous
              ? {
                  ...previous,
                  progress: { puzzleIndex: 0, placedPieces: [], updatedAt: new Date().toISOString() },
                  game: message.game,
                }
              : previous,
          );
          setLeaderboard((previous) => {
            const next = {
              top: message.leaderboard?.top || [],
              you: message.leaderboard?.you || null,
              totalPlayers: message.leaderboard?.totalPlayers || 0,
              onlineCount: message.leaderboard?.onlineCount ?? message.leaderboard?.totalPlayers ?? 0,
              registeredCount: message.leaderboard?.registeredCount ?? message.leaderboard?.totalPlayers ?? 0,
              finishedCount: message.leaderboard?.finishedCount || 0,
              winner: message.leaderboard?.winner || null,
              revision: message.leaderboard?.revision,
              generatedAt: message.leaderboard?.generatedAt || new Date().toISOString(),
            };
            if (previous && typeof next.revision === 'number' && next.revision < previous.revision) {
              return previous;
            }
            return next;
          });
          setResetCount((value) => value + 1);
          break;
        }
        case 'config_updated':
          updateSession((previous) =>
            previous ? { ...previous, game: message.game } : previous,
          );
          break;
        case 'error':
          setNotice(message.message || 'El servidor rechazó la última acción.');
          break;
        default:
          break;
      }
    };

    const connect = () => {
      if (disposed) return;
      setConnection((previous) => {
        if (previous === 'online') return previous;
        if (previous === 'unauthorized') return previous;
        if (everConnectedRef.current) return 'reconnecting';
        return 'connecting';
      });

      try {
        socket = new WebSocket(buildWebSocketUrl({ token }));
      } catch {
        attempts += 1;
        startPolling();
        reconnectTimer = window.setTimeout(connect, Math.min(5000, 700 + attempts * 700));
        return;
      }
      wsRef.current = socket;

      socket.onopen = () => {
        if (disposed) {
          socket.close();
          return;
        }
        attempts = 0;
        everConnectedRef.current = true;
        setConnection('online');
        stopPolling();
      };

      socket.onmessage = handleMessage;

      socket.onerror = () => {
        try {
          socket.close();
        } catch {
          // Sin efecto.
        }
      };

      socket.onclose = (event) => {
        if (disposed) return;
        if (wsRef.current === socket) wsRef.current = null;
        resolveAllPending('offline');

        if (event.code === 4001) {
          setConnection('unauthorized');
          stopPolling();
          onUnauthorized?.();
          return;
        }

        attempts += 1;
        setConnection(everConnectedRef.current ? 'reconnecting' : 'offline');
        startPolling();
        refreshViaHttp();
        reconnectTimer = window.setTimeout(connect, Math.min(5000, 700 + attempts * 700));
      };
    };

    connect();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && wsRef.current?.readyState !== WebSocket.OPEN) {
        refreshViaHttp();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      disposed = true;
      pollRef.current = null;
      window.clearTimeout(reconnectTimer);
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibility);
      for (const pending of pendingRef.current.values()) {
        window.clearTimeout(pending.timer);
        pending.resolve(emptySnapResult('disposed'));
      }
      pendingRef.current.clear();
      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;
        try {
          socket.close();
        } catch {
          // Sin efecto.
        }
      }
      if (wsRef.current === socket) wsRef.current = null;
    };
    // Las funciones estables vienen del contexto; el efecto solo depende de la sesión/token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, pollMs, applyAck, applyLeaderboard, resolveAllPending, updateSession, onUnauthorized]);

  const clearNotice = useCallback(() => setNotice(null), []);

  return {
    leaderboard,
    connection,
    notice,
    clearNotice,
    resetCount,
    sendSnap,
  };
}
