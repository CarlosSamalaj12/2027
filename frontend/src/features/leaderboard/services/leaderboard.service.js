import { request } from '../../../services/api.js';

export async function fetchLeaderboard({ limit = 10, token } = {}) {
  const data = await request(`/api/game/leaderboard?limit=${encodeURIComponent(limit)}`, { token });
  return data;
}
