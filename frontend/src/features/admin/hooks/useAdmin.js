import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearAdminKey,
  getAdminKey,
  setAdminKey as persistAdminKey,
} from '../../../services/storage.js';
import { validateImageFile } from '../../../utils/imageFile.js';
import {
  checkAdminKey,
  cleanupInactivePlayersRequest,
  clearAllPlayersRequest,
  createPuzzleRequest,
  deleteLogo,
  deleteMemoryCardRequest,
  deletePromoBanner,
  deletePuzzleRequest,
  fetchAdminOverview,
  fetchMemoryAdminOverview,
  fetchWordSearchAdminOverview,
  resetGameRequest,
  resetMemoryGameRequest,
  resetWordSearchGameRequest,
  saveEventConfig,
  setMemoryDifficultyRequest,
  startMemoryRoundRequest,
  startRoundRequest,
  startWordSearchRoundRequest,
  updateMemoryMaxPlayersRequest,
  updatePuzzleMaxPlayersRequest,
  updatePuzzleRequest,
  updateTargetRequest,
  updateWordSearchMaxPlayersRequest,
  updateWordSearchSettingsRequest,
  uploadLogo,
  uploadMemoryCardsRequest,
  uploadPromoBanner,
} from '../services/admin.service.js';

function fileError(file) {
  const error = validateImageFile(file);
  return error || null;
}

/**
 * Estado completo del panel: sesión de anfitrión (sessionStorage), datos, polling suave,
 * operaciones con estados de carga y avisos uniformes.
 */
export function useAdmin() {
  const initialKey = getAdminKey();
  const [adminKey, setAdminKeyState] = useState(initialKey);
  const [status, setStatus] = useState(initialKey ? 'checking' : 'idle');
  const [data, setData] = useState(null);
  const [loginError, setLoginError] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(null);
  const [bootNonce, setBootNonce] = useState(0);
  const keyRef = useRef(adminKey);
  keyRef.current = adminKey;

  const expireSession = useCallback((message = null) => {
    clearAdminKey();
    setAdminKeyState(null);
    setData(null);
    setLoginError(message);
    setNotice(null);
    setLoadError(null);
    setStatus('idle');
  }, []);

  useEffect(() => {
    if (!adminKey) {
      setStatus('idle');
      return undefined;
    }

    let cancelled = false;
    setStatus('checking');
    setLoadError(null);

    Promise.all([
      fetchAdminOverview(adminKey),
      fetchMemoryAdminOverview(adminKey),
      fetchWordSearchAdminOverview(adminKey),
    ])
      .then(([fresh, memoryFresh, wsFresh]) => {
        if (cancelled) return;
        setData({ ...fresh, memory: memoryFresh, wordsearch: wsFresh });
        setStatus('ready');
      })
      .catch((error) => {
        if (cancelled) return;
        if (error?.status === 401) {
          expireSession('Tu acceso venció. Ingresa la clave de nuevo.');
          return;
        }
        setLoadError(error);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [adminKey, bootNonce, expireSession]);

  // Polling suave para que las métricas y la tabla sigan vivos en el panel.
  useEffect(() => {
    if (status !== 'ready' || !adminKey) return undefined;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const [fresh, memoryFresh, wsFresh] = await Promise.all([
          fetchAdminOverview(adminKey),
          fetchMemoryAdminOverview(adminKey),
          fetchWordSearchAdminOverview(adminKey),
        ]);
        if (!cancelled) setData({ ...fresh, memory: memoryFresh, wordsearch: wsFresh });
      } catch (error) {
        if (!cancelled && error?.status === 401) {
          expireSession('Tu acceso venció. Ingresa la clave de nuevo.');
        }
      }
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [status, adminKey, expireSession]);

  // Los avisos de éxito desaparecen solos; los errores quedan hasta cerrarlos o reintentar.
  useEffect(() => {
    if (!notice || notice.type !== 'success') return undefined;
    const timer = window.setTimeout(() => setNotice(null), 5200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const login = useCallback(async (rawKey) => {
    const key = String(rawKey || '').trim();
    if (!key) {
      setLoginError('Ingresa la clave de anfitrión.');
      return false;
    }
    setBusy('login');
    setLoginError(null);
    try {
      await checkAdminKey(key);
      persistAdminKey(key);
      setAdminKeyState(key);
      setStatus('checking');
      return true;
    } catch (error) {
      setLoginError(
        error?.status === 401
          ? 'El PIN de anfitrión no es correcto. Revísalo e inténtalo de nuevo.'
          : error?.message || 'No pudimos validar el PIN.',
      );
      return false;
    } finally {
      setBusy(null);
    }
  }, []);

  const logout = useCallback(() => {
    expireSession(null);
  }, [expireSession]);

  const execute = useCallback(
    async (action, operation, successMessage) => {
      const key = keyRef.current;
      if (!key) {
        expireSession('Ingresa la clave de anfitrión.');
        return null;
      }
      setBusy(action);
      setNotice(null);
      try {
        const result = await operation(key);
        try {
          const [fresh, memoryFresh, wsFresh] = await Promise.all([
            fetchAdminOverview(key),
            fetchMemoryAdminOverview(key),
            fetchWordSearchAdminOverview(key),
          ]);
          setData({ ...fresh, memory: memoryFresh, wordsearch: wsFresh });
          setStatus('ready');
        } catch (refreshError) {
          if (refreshError?.status === 401) throw refreshError;
          // La mutación sí se aplicó; el siguiente polling actualizará la vista.
        }
        const message =
          typeof successMessage === 'function' ? successMessage(result) : successMessage;
        if (message) setNotice({ type: 'success', message });
        return result;
      } catch (error) {
        if (error?.status === 401) {
          expireSession('Tu acceso venció. Ingresa la clave de nuevo.');
        } else {
          setNotice({ type: 'error', message: error?.message || 'La operación no se pudo completar.' });
        }
        return null;
      } finally {
        setBusy(null);
      }
    },
    [expireSession],
  );

  const failFile = useCallback((file) => {
    const error = fileError(file);
    if (error) {
      setNotice({ type: 'error', message: error });
      return true;
    }
    return false;
  }, []);

  const actions = {
    login,
    logout,
    retryBoot: () => setBootNonce((value) => value + 1),
    refresh: () => execute('refresh', async () => null, 'Datos actualizados.'),
    clearNotice: () => setNotice(null),
    saveConfig: (payload) =>
      execute('config', (key) => saveEventConfig(key, payload), 'Marca y publicidad guardadas.'),
    changeLogo: (file) => {
      if (failFile(file)) return Promise.resolve(null);
      return execute('logo', (key) => uploadLogo(key, file), 'Logo convertido a WebP y actualizado.');
    },
    removeLogo: () =>
      execute('logo', (key) => deleteLogo(key), 'Logo eliminado. Se usará el monograma del evento.'),
    changePromoBanner: (file) => {
      if (failFile(file)) return Promise.resolve(null);
      return execute(
        'promoBanner',
        (key) => uploadPromoBanner(key, file),
        'Banner convertido a WebP y actualizado.',
      );
    },
    removePromoBanner: () =>
      execute('promoBanner', (key) => deletePromoBanner(key), 'Banner promocional eliminado.'),
    addPuzzle: ({ title, cols, rows, file }) => {
      if (failFile(file)) return Promise.resolve(null);
      return execute(
        'addPuzzle',
        (key) => createPuzzleRequest(key, { title, cols, rows, file }),
        'Obra convertida a WebP y añadida a la galería.',
      );
    },
    editPuzzle: (id, { title, cols, rows, file }) => {
      if (file && failFile(file)) return Promise.resolve(null);
      return execute(
        'editPuzzle',
        (key) => updatePuzzleRequest(key, id, { title, cols, rows, file: file || null }),
        (result) =>
          result?.reset
            ? 'Obra actualizada. El avance de la partida se reinició.'
            : 'Obra actualizada.',
      );
    },
    removePuzzle: (id) =>
      execute(
        'removePuzzle',
        (key) => deletePuzzleRequest(key, id),
        'Obra eliminada. El avance de la partida se reinició.',
      ),
    setTarget: (targetPuzzles) =>
      execute(
        'target',
        (key) => updateTargetRequest(key, targetPuzzles),
        (result) =>
          result?.reset
            ? 'Meta actualizada. El avance de la partida se reinició.'
            : 'La meta no cambió.',
      ),
    setPuzzleMaxPlayers: (maxPlayers) =>
      execute(
        'puzzleMaxPlayers',
        (key) => updatePuzzleMaxPlayersRequest(key, maxPlayers),
        maxPlayers > 0
          ? `Cupo de Rompecabezas fijado en ${maxPlayers} jugadores por ronda.`
          : 'Rompecabezas cambiado a sin límite de jugadores.',
      ),
    resetGame: () =>
      execute(
        'reset',
        (key) => resetGameRequest(key),
        'Partida reiniciada. Todos los invitados volvieron a la sala de espera.',
      ),
    startRound: () =>
      execute(
        'start',
        (key) => startRoundRequest(key),
        '¡Cuenta regresiva de 5 segundos iniciada en todos los dispositivos!',
      ),
    cleanupInactive: () =>
      execute(
        'cleanupInactive',
        (key) => cleanupInactivePlayersRequest(key),
        (result) =>
          result?.removed > 0
            ? `Se eliminaron ${result.removed} ${result.removed === 1 ? 'jugador inactivo' : 'jugadores inactivos'}. Quedan ${result.remaining} activos.`
            : 'No había jugadores inactivos para eliminar.',
      ),
    clearAllPlayers: () =>
      execute(
        'clearAll',
        (key) => clearAllPlayersRequest(key),
        'Lista vaciada por completo. Todos los invitados deberán registrarse de nuevo.',
      ),
    setMemoryDifficulty: (difficulty) =>
      execute(
        'memoryDifficulty',
        (key) => setMemoryDifficultyRequest(key, difficulty),
        'Dificultad de Memoria actualizada. La sala volvió a espera con mazo nuevo.',
      ),
    setMemoryMaxPlayers: (maxPlayers) =>
      execute(
        'memoryMaxPlayers',
        (key) => updateMemoryMaxPlayersRequest(key, maxPlayers),
        maxPlayers > 0
          ? `Cupo de Memoria fijado en ${maxPlayers} jugadores por ronda.`
          : 'Memoria cambiada a sin límite de jugadores.',
      ),
    startMemoryRound: () =>
      execute(
        'memoryStart',
        (key) => startMemoryRoundRequest(key),
        '¡Cuenta regresiva de 5 segundos iniciada en Memoria!',
      ),
    resetMemoryGame: () =>
      execute(
        'memoryReset',
        (key) => resetMemoryGameRequest(key),
        'Sala de Memoria reiniciada a sala de espera.',
      ),
    uploadMemoryCards: (files) => {
      const list = Array.from(files || []);
      for (const file of list) {
        if (failFile(file)) return Promise.resolve(null);
      }
      if (list.length === 0) return Promise.resolve(null);
      return execute(
        'memoryCards',
        (key) => uploadMemoryCardsRequest(key, list),
        (res) =>
          `Se ${res?.added === 1 ? 'subió 1 tarjeta' : `subieron ${res?.added || list.length} tarjetas`} en WebP (600×800).`,
      );
    },
    deleteMemoryCard: (id) =>
      execute(
        'memoryCardDelete',
        (key) => deleteMemoryCardRequest(key, id),
        'Tarjeta eliminada de la sala de Memoria.',
      ),
    updateWordSearchSettings: (payload) =>
      execute(
        'wsSettings',
        (key) => updateWordSearchSettingsRequest(key, payload),
        'Configuración de Sopa de Letras actualizada con tablero mezclado.',
      ),
    setWordSearchMaxPlayers: (maxPlayers) =>
      execute(
        'wsMaxPlayers',
        (key) => updateWordSearchMaxPlayersRequest(key, maxPlayers),
        maxPlayers > 0
          ? `Cupo de Sopa de Letras fijado en ${maxPlayers} jugadores por ronda.`
          : 'Sopa de Letras cambiada a sin límite de jugadores.',
      ),
    startWordSearchRound: () =>
      execute(
        'wsStart',
        (key) => startWordSearchRoundRequest(key),
        '¡Cuenta regresiva de 5 segundos iniciada en Sopa de Letras!',
      ),
    resetWordSearchGame: () =>
      execute(
        'wsReset',
        (key) => resetWordSearchGameRequest(key),
        'Sopa de Letras mezclada y reiniciada a sala de espera.',
      ),
  };

  return {
    status,
    data,
    busy,
    notice,
    loginError,
    loadError,
    ...actions,
  };
}
