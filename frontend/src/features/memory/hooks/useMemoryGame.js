import { useCallback, useEffect, useRef, useState } from 'react';
import { buildWebSocketUrl } from '../../../services/api.js';
import {
  fetchMemoryLeaderboard,
  fetchMemoryMe,
  sendMemoryMove,
} from '../services/memory.service.js';

function snapshotFromMessage(msg) {
  return {
    top: msg.top || [],
    you: msg.you || null,
    totalPlayers: msg.totalPlayers || 0,
    onlineCount: msg.onlineCount ?? msg.totalPlayers ?? 0,
    registeredCount: msg.registeredCount ?? msg.totalPlayers ?? 0,
    finishedCount: msg.finishedCount || 0,
    winner: msg.winner || null,
    revision: msg.revision,
    generatedAt: msg.generatedAt,
  };
}

/**
 * Conexión en vivo de un invitado en la sala de Memoria (/memory):
 * WebSocket autenticado (?token=...&game=memory) + respaldo HTTP.
 */
export function useMemoryGame({ token, onUnauthorized, pollMs = 3000 }) {
  const [session, setSession] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [status, setStatus] = useState('loading');
  const [connection, setConnection] = useState('connecting');
  const [error, setError] = useState(null);
  const [resetCount, setResetCount] = useState(0);

  const wsRef = useRef(null);
  const httpChainRef = useRef(Promise.resolve());

  const applyLeaderboard = useCallback((incoming) => {
    if (!incoming) return;
    setLeaderboard((prev) => {
      if (!prev) return incoming;
      if (
        typeof incoming.revision === 'number' &&
        typeof prev.revision === 'number' &&
        incoming.revision < prev.revision
      ) {
        return prev;
      }
      return { ...prev, ...incoming };
    });
  }, []);

  const submitMove = useCallback(
    ({ pairId = null, matched = false, moves = null, elapsedMs = 0 }) => {
      const run = async () => {
        try {
          const result = await sendMemoryMove(token, { pairId, matched, moves, elapsedMs });
          if (result?.leaderboard) applyLeaderboard(result.leaderboard);
          setSession((prev) => {
            if (!prev) return prev;
            const nextProgress = result?.progress || prev.progress;
            const nextGame = result?.winner ? { ...prev.game, winner: result.winner } : prev.game;
            return { ...prev, progress: nextProgress, game: nextGame };
          });
          return result;
        } catch (err) {
          if (err?.status === 401) {
            setConnection('unauthorized');
            onUnauthorized?.();
          }
          return { ok: false, reason: err?.code || 'error' };
        }
      };
      httpChainRef.current = httpChainRef.current.then(run, run);
      return httpChainRef.current;
    },
    [applyLeaderboard, onUnauthorized, token],
  );

  useEffect(() => {
    if (!token) return undefined;

    let disposed = false;
    let socket = null;
    let reconnectTimer = null;
    let pollTimer = null;
    let attempts = 0;

    const loadViaHttp = async () => {
      try {
        const [freshSession, freshLb] = await Promise.all([
          fetchMemoryMe(token),
          fetchMemoryLeaderboard({ limit: 20, token }),
        ]);
        if (disposed) return;
        setSession(freshSession);
        applyLeaderboard(snapshotFromMessage(freshLb));
        setStatus('ready');
        setError(null);
      } catch (err) {
        if (disposed) return;
        if (err?.status === 401) {
          setConnection('unauthorized');
          onUnauthorized?.();
          return;
        }
        setError(err);
        setStatus((prev) => (prev === 'ready' ? 'ready' : 'error'));
      }
    };

    const startPolling = () => {
      if (pollTimer) return;
      pollTimer = window.setInterval(loadViaHttp, pollMs);
    };

    const stopPolling = () => {
      if (!pollTimer) return;
      window.clearInterval(pollTimer);
      pollTimer = null;
    };

    const connect = () => {
      if (disposed) return;
      setConnection(attempts === 0 ? 'connecting' : 'reconnecting');
      try {
        socket = new WebSocket(buildWebSocketUrl({ token, game: 'memory' }));
        wsRef.current = socket;
      } catch {
        startPolling();
        return;
      }

      socket.onopen = () => {
        if (disposed) {
          socket.close();
          return;
        }
        attempts = 0;
        setConnection('online');
        stopPolling();
      };

      socket.onmessage = (event) => {
        if (disposed) return;
        let message;
        try {
          message = JSON.parse(event.data);
        } catch {
          return;
        }

        switch (message.type) {
          case 'session': {
            const { type, ...rest } = message;
            void type;
            setSession(rest);
            applyLeaderboard(rest.leaderboard || null);
            setStatus('ready');
            setError(null);
            break;
          }
          case 'leaderboard_tick':
            applyLeaderboard(snapshotFromMessage(message));
            break;
          case 'config_updated':
            setSession((prev) => (prev ? { ...prev, game: message.game } : prev));
            break;
          case 'game_over':
            setSession((prev) =>
              prev ? { ...prev, game: { ...prev.game, winner: message.winner } } : prev,
            );
            setLeaderboard((prev) => (prev ? { ...prev, winner: message.winner } : prev));
            break;
          case 'game_reset':
            setSession((prev) =>
              prev
                ? {
                    ...prev,
                    progress: { matchedPairs: [], moves: 0, elapsedMs: 0, updatedAt: new Date().toISOString() },
                    game: message.game,
                  }
                : prev,
            );
            if (message.leaderboard) applyLeaderboard(snapshotFromMessage(message.leaderboard));
            setResetCount((v) => v + 1);
            break;
          default:
            break;
        }
      };

      socket.onerror = () => {
        try {
          socket.close();
        } catch {
          // Sin efecto.
        }
      };

      socket.onclose = (event) => {
        if (disposed) return;
        if (event.code === 4001) {
          setConnection('unauthorized');
          onUnauthorized?.();
          return;
        }
        attempts += 1;
        setConnection('polling');
        startPolling();
        const delay = Math.min(5000, 700 + attempts * 700);
        reconnectTimer = window.setTimeout(connect, delay);
      };
    };

    loadViaHttp();
    connect();
    startPolling();

    return () => {
      disposed = true;
      window.clearTimeout(reconnectTimer);
      stopPolling();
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
      wsRef.current = null;
    };
  }, [applyLeaderboard, onUnauthorized, pollMs, token]);

  const applyJoinedSession = useCallback(
    (freshSession) => {
      if (!freshSession) return;
      setSession(freshSession);
      if (freshSession.leaderboard) applyLeaderboard(freshSession.leaderboard);
    },
    [applyLeaderboard],
  );

  return {
    session,
    leaderboard,
    status,
    connection,
    error,
    resetCount,
    submitMove,
    applyJoinedSession,
  };
}
