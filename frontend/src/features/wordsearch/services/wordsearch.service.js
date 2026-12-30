import { request } from '../../../services/api.js';

export function fetchWordSearchMe(token) {
  return request('/api/wordsearch/me', { token });
}

export function fetchWordSearchState() {
  return request('/api/wordsearch/state');
}

export function fetchWordSearchLeaderboard({ limit = 15, token } = {}) {
  return request(`/api/wordsearch/leaderboard?limit=${encodeURIComponent(limit)}`, { token });
}

export function sendWordSearchFound(token, { word, hintsUsed, elapsedMs }) {
  return request('/api/wordsearch/found', {
    method: 'POST',
    token,
    body: { word, hintsUsed, elapsedMs },
  });
}

export function joinWordSearchRoomHttp(token) {
  return request('/api/wordsearch/join', {
    method: 'POST',
    token,
    body: {},
  });
}
