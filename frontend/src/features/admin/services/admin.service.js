import { request, uploadImage } from '../../../services/api.js';

export function checkAdminKey(adminKey) {
  return request('/api/admin/auth', { method: 'POST', adminKey, body: {} });
}

export function fetchAdminOverview(adminKey, signal) {
  return request('/api/admin/overview', { adminKey, signal });
}

export function saveEventConfig(adminKey, payload) {
  return request('/api/admin/config', { method: 'PUT', adminKey, body: payload });
}

export function uploadLogo(adminKey, file) {
  return uploadImage('/api/admin/config/logo', { file, adminKey, method: 'PUT' });
}

export function deleteLogo(adminKey) {
  return request('/api/admin/config/logo', { method: 'DELETE', adminKey });
}

export function uploadPromoBanner(adminKey, file) {
  return uploadImage('/api/admin/config/promo-banner', { file, adminKey, method: 'PUT' });
}

export function deletePromoBanner(adminKey) {
  return request('/api/admin/config/promo-banner', { method: 'DELETE', adminKey });
}

export function createPuzzleRequest(adminKey, { title, cols, rows, file }) {
  return uploadImage('/api/admin/puzzles', {
    file,
    fields: { title, cols, rows },
    adminKey,
    method: 'POST',
  });
}

export function updatePuzzleRequest(adminKey, id, { title, cols, rows, file }) {
  return uploadImage(`/api/admin/puzzles/${encodeURIComponent(id)}`, {
    file: file || undefined,
    fields: { title, cols, rows },
    adminKey,
    method: 'PUT',
  });
}

export function deletePuzzleRequest(adminKey, id) {
  return request(`/api/admin/puzzles/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    adminKey,
  });
}

export function updateTargetRequest(adminKey, targetPuzzles) {
  return request('/api/admin/settings', {
    method: 'PATCH',
    adminKey,
    body: { targetPuzzles },
  });
}

export function updatePuzzleMaxPlayersRequest(adminKey, maxPlayers) {
  return request('/api/admin/puzzle/max-players', {
    method: 'PATCH',
    adminKey,
    body: { maxPlayers },
  });
}

export function resetGameRequest(adminKey) {
  return request('/api/admin/reset', { method: 'POST', adminKey });
}

export function startRoundRequest(adminKey) {
  return request('/api/admin/start', { method: 'POST', adminKey });
}

export function cleanupInactivePlayersRequest(adminKey) {
  return request('/api/admin/players/cleanup', { method: 'POST', adminKey });
}

export function clearAllPlayersRequest(adminKey) {
  return request('/api/admin/players', { method: 'DELETE', adminKey });
}

export function fetchMemoryAdminOverview(adminKey, signal) {
  return request('/api/admin/memory/overview', { adminKey, signal });
}

export function setMemoryDifficultyRequest(adminKey, difficulty) {
  return request('/api/admin/memory/difficulty', {
    method: 'PATCH',
    adminKey,
    body: { difficulty },
  });
}

export function updateMemoryMaxPlayersRequest(adminKey, maxPlayers) {
  return request('/api/admin/memory/max-players', {
    method: 'PATCH',
    adminKey,
    body: { maxPlayers },
  });
}

export function startMemoryRoundRequest(adminKey) {
  return request('/api/admin/memory/start', { method: 'POST', adminKey });
}

export function resetMemoryGameRequest(adminKey) {
  return request('/api/admin/memory/reset', { method: 'POST', adminKey });
}

export function uploadMemoryCardsRequest(adminKey, files) {
  const form = new FormData();
  for (const file of files) {
    form.append('images', file);
  }
  return request('/api/admin/memory/cards', { method: 'POST', body: form, adminKey });
}

export function deleteMemoryCardRequest(adminKey, id) {
  return request(`/api/admin/memory/cards/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    adminKey,
  });
}

export function fetchWordSearchAdminOverview(adminKey, signal) {
  return request('/api/admin/wordsearch/overview', { adminKey, signal });
}

export function updateWordSearchSettingsRequest(adminKey, { theme, gridSize, customWords }) {
  const body = { theme, gridSize };
  if (customWords !== undefined) body.customWords = customWords;
  return request('/api/admin/wordsearch/settings', {
    method: 'PATCH',
    adminKey,
    body,
  });
}

export function updateWordSearchMaxPlayersRequest(adminKey, maxPlayers) {
  return request('/api/admin/wordsearch/max-players', {
    method: 'PATCH',
    adminKey,
    body: { maxPlayers },
  });
}

export function startWordSearchRoundRequest(adminKey) {
  return request('/api/admin/wordsearch/start', { method: 'POST', adminKey });
}

export function resetWordSearchGameRequest(adminKey) {
  return request('/api/admin/wordsearch/reset', { method: 'POST', adminKey });
}
