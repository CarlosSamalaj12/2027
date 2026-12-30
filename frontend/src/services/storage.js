const PLAYER_TOKEN_KEY = 'museo.puzzle.player.token.v1';
const ADMIN_KEY_KEY = 'museo.puzzle.admin.key.v1';

function safeGet(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage, key, value) {
  try {
    storage.setItem(key, value);
  } catch {
    // Safari privado o almacenamiento lleno: la sesión sigue viva en memoria.
  }
}

function safeRemove(storage, key) {
  try {
    storage.removeItem(key);
  } catch {
    // Sin efecto.
  }
}

export function getPlayerToken() {
  return safeGet(window.localStorage, PLAYER_TOKEN_KEY);
}

export function setPlayerToken(token) {
  safeSet(window.localStorage, PLAYER_TOKEN_KEY, token);
}

export function clearPlayerToken() {
  safeRemove(window.localStorage, PLAYER_TOKEN_KEY);
}

/** La clave de anfitrión solo vive en la pestaña actual. */
export function getAdminKey() {
  return safeGet(window.sessionStorage, ADMIN_KEY_KEY);
}

export function setAdminKey(key) {
  safeSet(window.sessionStorage, ADMIN_KEY_KEY, key);
}

export function clearAdminKey() {
  safeRemove(window.sessionStorage, ADMIN_KEY_KEY);
}
