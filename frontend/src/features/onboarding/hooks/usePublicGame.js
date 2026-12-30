import { useCallback, useEffect, useState } from 'react';
import { fetchPublicGame } from '../services/player.service.js';

/**
 * Estado público del evento para la portada (marca, obras, meta y ganador actual).
 */
export function usePublicGame(enabled = true) {
  const [game, setGame] = useState(null);
  const [status, setStatus] = useState(enabled ? 'loading' : 'idle');
  const [error, setError] = useState(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setStatus('idle');
      return undefined;
    }

    const controller = new AbortController();
    let cancelled = false;
    setStatus('loading');
    setError(null);

    fetchPublicGame(controller.signal)
      .then((freshGame) => {
        if (cancelled) return;
        setGame(freshGame);
        setStatus('ready');
      })
      .catch((requestError) => {
        if (cancelled || requestError?.name === 'AbortError') return;
        setError(requestError);
        setStatus('error');
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [enabled, nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  return { game, status, error, reload };
}
