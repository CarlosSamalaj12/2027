import { request } from '../../../services/api.js';

export function fetchMemoryMe(token) {
  return request('/api/memory/me', { token });
}

export function fetchMemoryState() {
  return request('/api/memory/state');
}

export function fetchMemoryLeaderboard({ limit = 15, token } = {}) {
  return request(`/api/memory/leaderboard?limit=${encodeURIComponent(limit)}`, { token });
}

export function sendMemoryMove(token, { pairId, matched, moves = null, elapsedMs }) {
  return request('/api/memory/move', {
    method: 'POST',
    token,
    body: { pairId, matched, moves, elapsedMs },
  });
}

export function joinMemoryRoomHttp(token) {
  return request('/api/memory/join', {
    method: 'POST',
    token,
    body: {},
  });
}
