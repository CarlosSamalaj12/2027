import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearPlayerToken,
  getPlayerToken,
  setPlayerToken,
} from '../services/storage.js';
import { fetchMe, registerPlayer } from '../features/onboarding/services/player.service.js';

const PlayerContext = createContext(null);

/**
 * Sesión persistente del invitado:
 * token en localStorage + sesión reconstruida desde el servidor al recargar.
 */
export function PlayerProvider({ children }) {
  const [token, setToken] = useState(() => getPlayerToken());
  const [session, setSessionState] = useState(null);
  const [status, setStatus] = useState(() => (getPlayerToken() ? 'loading' : 'idle'));
  const [error, setError] = useState(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const skipHydrateForToken = useRef(null);

  useEffect(() => {
    if (!token) {
      setSessionState(null);
      setStatus('idle');
      return undefined;
    }

    // El registro ya trae la sesión; no hace falta volver a pedirla.
    if (skipHydrateForToken.current === token) {
      skipHydrateForToken.current = null;
      return undefined;
    }

    let cancelled = false;
    setStatus('loading');
    setError(null);

    fetchMe(token)
      .then((freshSession) => {
        if (cancelled) return;
        setSessionState(freshSession);
        setStatus('ready');
      })
      .catch((requestError) => {
        if (cancelled) return;
        if (requestError?.status === 401) {
          clearPlayerToken();
          setToken(null);
          setSessionState(null);
          setStatus('idle');
          setError('Tu sesión expiró. Ingresa de nuevo para continuar.');
          return;
        }
        setError(requestError);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [token, reloadNonce]);

  const updateSession = useCallback((updater) => {
    setSessionState((previous) => {
      if (!previous) return previous;
      return typeof updater === 'function' ? updater(previous) : updater;
    });
  }, []);

  const register = useCallback(async ({ nombre, apellido }) => {
    const result = await registerPlayer({ nombre, apellido });
    skipHydrateForToken.current = result.token;
    setPlayerToken(result.token);
    setSessionState(result.session);
    setError(null);
    setStatus('ready');
    setToken(result.token);
    return result.session;
  }, []);

  const logout = useCallback(() => {
    clearPlayerToken();
    skipHydrateForToken.current = null;
    setToken(null);
    setSessionState(null);
    setError(null);
    setStatus('idle');
  }, []);

  const retry = useCallback(() => {
    setReloadNonce((value) => value + 1);
  }, []);

  const value = useMemo(
    () => ({
      token,
      session,
      status,
      error,
      register,
      logout,
      retry,
      updateSession,
      clearError: () => setError(null),
    }),
    [token, session, status, error, register, logout, retry, updateSession],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const context = useContext(PlayerContext);
  if (!context) throw new Error('usePlayer debe usarse dentro de PlayerProvider.');
  return context;
}
