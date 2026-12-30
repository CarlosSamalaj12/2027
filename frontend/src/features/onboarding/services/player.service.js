import { request } from '../../../services/api.js';

export function registerPlayer({ nombre, apellido }) {
  return request('/api/players/register', {
    method: 'POST',
    body: { nombre, apellido },
  });
}

export function fetchMe(token, signal) {
  return request('/api/players/me', { token, signal });
}

export async function fetchPublicGame(signal) {
  const data = await request('/api/game/state', { signal });
  return data.game;
}
