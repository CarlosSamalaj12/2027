import { useEffect, useState } from 'react';

/**
 * Calcula el estado efectivo de la ronda ('waiting' | 'countdown' | 'playing')
 * y los segundos restantes usando `remainingMs` enviado por el servidor,
 * evitando desfases si el reloj del celular está adelantado o atrasado.
 */
export function useRoundCountdown(round) {
  const serverStatus = round?.status || 'playing';
  const startsAt = round?.startsAt || null;
  const serverRemainingMs = Number(round?.remainingMs || 0);
  const serverNow = round?.serverNow || null;

  const [deadline, setDeadline] = useState(null);
  const [remainingMs, setRemainingMs] = useState(serverRemainingMs);

  useEffect(() => {
    if (serverStatus !== 'countdown') {
      setDeadline(null);
      setRemainingMs(0);
      return;
    }

    const baseRemaining =
      serverRemainingMs > 0
        ? serverRemainingMs
        : startsAt
          ? Math.max(0, Date.parse(startsAt) - Date.now())
          : 0;

    const target = Date.now() + baseRemaining;
    setDeadline(target);
    setRemainingMs(baseRemaining);
  }, [serverStatus, startsAt, serverRemainingMs, serverNow]);

  useEffect(() => {
    if (!deadline) return undefined;

    const tick = () => {
      const left = Math.max(0, deadline - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        setDeadline(null);
      }
    };

    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const effectiveStatus =
    serverStatus === 'countdown' && remainingMs > 0
      ? 'countdown'
      : serverStatus === 'countdown' && remainingMs <= 0
        ? 'playing'
        : serverStatus;

  const secondsLeft = effectiveStatus === 'countdown' ? Math.max(1, Math.ceil(remainingMs / 1000)) : 0;

  return {
    status: effectiveStatus,
    secondsLeft,
    remainingMs,
  };
}
