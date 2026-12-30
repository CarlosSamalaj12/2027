import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Gestiona la reserva atómica de cupo en una sala de juego:
 * - Al entrar por primera vez reclama cupo automáticamente.
 * - Al recargar conserva el lugar si el servidor indica `game.hasSeat === true`.
 * - Al recibir un reinicio (`resetCount`) con límite activo (`maxPlayers > 0`), muestra
 *   el aviso "Unirme a la nueva ronda" para dar oportunidad justa a nuevos invitados.
 */
export function useRoomSeat({
  token,
  game,
  resetCount = 0,
  joinRequest,
  onSessionUpdate,
  onUnauthorized,
  disabled = false,
}) {
  const maxPlayers = Math.max(0, Number(game?.maxPlayers || 0));
  const seatsUsed = Math.max(0, Number(game?.seatsUsed || 0));
  const hasSeat = Boolean(game?.hasSeat);
  const revision = game?.revision ?? null;

  const [mode, setMode] = useState('checking'); // 'checking' | 'admitted' | 'full' | 'rejoin_prompt'
  const [joining, setJoining] = useState(false);

  const prevResetRef = useRef(resetCount);
  const autoAttemptedRevRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const attemptJoin = useCallback(async () => {
    if (!token || !joinRequest) return { admitted: false };
    setJoining(true);
    try {
      const res = await joinRequest(token);
      if (!mountedRef.current) return { admitted: false };
      if (res?.session) onSessionUpdate?.(res.session);
      if (res?.seat?.admitted) {
        setMode('admitted');
        return { admitted: true, seat: res.seat };
      }
      setMode('full');
      return { admitted: false, seat: res?.seat || null };
    } catch (err) {
      if (!mountedRef.current) return { admitted: false };
      if (err?.status === 401) {
        onUnauthorized?.();
      }
      return { admitted: false, error: err };
    } finally {
      if (mountedRef.current) setJoining(false);
    }
  }, [joinRequest, onSessionUpdate, onUnauthorized, token]);

  // Al detectar reinicio de ronda en vivo: si hay límite, pedir confirmación explícita de nuevo cupo.
  useEffect(() => {
    if (resetCount === prevResetRef.current) return;
    prevResetRef.current = resetCount;
    autoAttemptedRevRef.current = revision;
    if (maxPlayers > 0) {
      setMode('rejoin_prompt');
    } else {
      setMode('admitted');
      // Registra silenciosamente la participación aunque sea sin límite.
      if (token && joinRequest) {
        joinRequest(token)
          .then((res) => {
            if (mountedRef.current && res?.session) onSessionUpdate?.(res.session);
          })
          .catch(() => {});
      }
    }
  }, [resetCount, maxPlayers, revision, token, joinRequest, onSessionUpdate]);

  // Sincronización inicial / al recargar / al cambiar estado del servidor.
  useEffect(() => {
    if (disabled || !token || !game) return;

    if (hasSeat) {
      setMode('admitted');
      return;
    }

    if (mode === 'rejoin_prompt') return;

    if (maxPlayers === 0) {
      setMode('admitted');
      if (autoAttemptedRevRef.current !== revision) {
        autoAttemptedRevRef.current = revision;
        joinRequest(token)
          .then((res) => {
            if (mountedRef.current && res?.session) onSessionUpdate?.(res.session);
          })
          .catch(() => {});
      }
      return;
    }

    // Sala con límite activo y el usuario aún no tiene cupo: reclamar automáticamente al entrar.
    if (autoAttemptedRevRef.current !== revision) {
      autoAttemptedRevRef.current = revision;
      setMode('checking');
      attemptJoin();
    }
  }, [attemptJoin, disabled, game, hasSeat, joinRequest, maxPlayers, mode, onSessionUpdate, revision, token]);

  const spotAvailableNow = maxPlayers === 0 || seatsUsed < maxPlayers;

  return {
    mode,
    joining,
    maxPlayers,
    seatsUsed,
    hasSeat,
    spotAvailableNow,
    blocked: !disabled && mode !== 'admitted',
    attemptJoin,
  };
}
