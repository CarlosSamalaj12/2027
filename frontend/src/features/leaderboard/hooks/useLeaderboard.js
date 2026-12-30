import { useCallback, useEffect, useRef, useState } from 'react';
import { buildWebSocketUrl } from '../../../services/api.js';
import { fetchLeaderboard } from '../services/leaderboard.service.js';
import { fetchPublicGame } from '../../onboarding/services/player.service.js';
import {
  fetchMemoryLeaderboard,
  fetchMemoryState,
} from '../../memory/services/memory.service.js';
import {
  fetchWordSearchLeaderboard,
  fetchWordSearchState,
} from '../../wordsearch/services/wordsearch.service.js';

function snapshotFromMessage(message) {
  return {
    top: message.top || [],
    you: null,
    totalPlayers: message.totalPlayers || 0,
    onlineCount: message.onlineCount ?? message.totalPlayers ?? 0,
    registeredCount: message.registeredCount ?? message.totalPlayers ?? 0,
    finishedCount: message.finishedCount || 0,
    winner: message.winner || null,
    revision: message.revision,
    generatedAt: message.generatedAt,
  };
}

function mergeSnapshot(previous, incoming) {
  if (!previous) return incoming;
  if (
    typeof incoming.revision === 'number' &&
    typeof previous.revision === 'number' &&
    incoming.revision < previous.revision
  ) {
    return previous;
  }
  if (incoming.revision === previous.revision && previous.generatedAt && incoming.generatedAt) {
    const previousTime = Date.parse(previous.generatedAt);
    const incomingTime = Date.parse(incoming.generatedAt);
    if (Number.isFinite(previousTime) && Number.isFinite(incomingTime) && incomingTime < previousTime) {
      return previous;
    }
  }
  return { ...previous, ...incoming, you: null };
}

/**
 * Feed de solo lectura para TV y panel admin.
 * WebSocket (role=viewer) como vía principal + sondeo REST de respaldo y reconexión automática.
 */
export function useLeaderboard({ limit = 12, pollMs = 3000, gameMode = 'puzzle' } = {}) {
  const [game, setGame] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [status, setStatus] = useState('loading');
  const [connection, setConnection] = useState('connecting');
  const [error, setError] = useState(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const gameRef = useRef(null);

  const applyGame = useCallback((updater) => {
    setGame((previous) => {
      const next = typeof updater === 'function' ? updater(previous) : updater;
      gameRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    let disposed = false;
    let socket = null;
    let reconnectTimer = null;
    let pollTimer = null;
    let attempts = 0;

    setGame(null);
    setSnapshot(null);
    setStatus('loading');
    gameRef.current = null;

    const loadViaHttp = async () => {
      const [freshGame, freshLeaderboard] =
        gameMode === 'memory'
          ? await Promise.all([
              fetchMemoryState().then((d) => d.game),
              fetchMemoryLeaderboard({ limit }),
            ])
          : gameMode === 'wordsearch'
            ? await Promise.all([
                fetchWordSearchState().then((d) => d.game),
                fetchWordSearchLeaderboard({ limit }),
              ])
            : await Promise.all([
                fetchPublicGame(),
                fetchLeaderboard({ limit }),
              ]);
      if (disposed) return;
      applyGame((previous) => {
        if (
          previous &&
          typeof freshGame.revision === 'number' &&
          typeof previous.revision === 'number' &&
          freshGame.revision < previous.revision
        ) {
          return previous;
        }
        return freshGame;
      });
      setSnapshot((previous) =>
        mergeSnapshot(previous, {
          top: freshLeaderboard.top || [],
          you: null,
          totalPlayers: freshLeaderboard.totalPlayers || 0,
          onlineCount: freshLeaderboard.onlineCount ?? freshLeaderboard.totalPlayers ?? 0,
          registeredCount: freshLeaderboard.registeredCount ?? freshLeaderboard.totalPlayers ?? 0,
          finishedCount: freshLeaderboard.finishedCount || 0,
          winner: freshLeaderboard.winner || null,
          revision: freshLeaderboard.revision,
          generatedAt: freshLeaderboard.generatedAt,
        }),
      );
      setStatus('ready');
      setError(null);
    };

    const pollSafely = () => {
      loadViaHttp().catch((requestError) => {
        if (disposed) return;
        // Si aún no hay datos, la pantalla muestra error con botón de reintento.
        // Si ya había datos, conserva el último estado conocido mientras reconecta.
        if (!gameRef.current) {
          setError(requestError);
          setStatus('error');
        }
      });
    };

    const startPolling = () => {
      if (pollTimer) return;
      pollTimer = window.setInterval(pollSafely, pollMs);
    };

    const stopPolling = () => {
      if (!pollTimer) return;
      window.clearInterval(pollTimer);
      pollTimer = null;
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      attempts += 1;
      startPolling();
      const delay = Math.min(5000, 700 + attempts * 700);
      reconnectTimer = window.setTimeout(connect, delay);
    };

    const connect = () => {
      if (disposed) return;
      if (!socket || socket.readyState === WebSocket.CLOSED || socket.readyState === WebSocket.CLOSING) {
        setConnection(attempts === 0 ? 'connecting' : 'offline');
      }
      try {
        socket = new WebSocket(
          buildWebSocketUrl({
            role: 'viewer',
            game: gameMode === 'memory' || gameMode === 'wordsearch' ? gameMode : undefined,
          }),
        );
      } catch {
        scheduleReconnect();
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
          case 'session':
            applyGame(message.game);
            setSnapshot(mergeSnapshot(null, { ...message.leaderboard, you: null }));
            setStatus('ready');
            setError(null);
            break;
          case 'leaderboard_tick':
            setSnapshot((previous) => mergeSnapshot(previous, snapshotFromMessage(message)));
            setStatus('ready');
            break;
          case 'game_over':
            applyGame((previous) => (previous ? { ...previous, winner: message.winner } : previous));
            break;
          case 'game_reset':
            applyGame(message.game);
            setSnapshot((previous) =>
              mergeSnapshot(previous, {
                ...(message.leaderboard || {}),
                top: message.leaderboard?.top || [],
                you: null,
              }),
            );
            break;
          case 'config_updated':
            applyGame(message.game);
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

      socket.onclose = () => {
        if (disposed) return;
        setConnection('offline');
        scheduleReconnect();
      };
    };

    // Carga inicial por REST: pinta la pantalla aunque el WebSocket tarde en abrir.
    pollSafely();
    connect();
    startPolling();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && socket?.readyState !== WebSocket.OPEN) {
        pollSafely();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      disposed = true;
      window.clearTimeout(reconnectTimer);
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibility);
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
    };
  }, [applyGame, gameMode, limit, pollMs, reloadNonce]);

  const reload = useCallback(() => setReloadNonce((value) => value + 1), []);

  return { game, snapshot, status, connection, error, reload };
}
