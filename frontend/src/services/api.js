const rawApiBase = String(import.meta.env.VITE_API_URL || '').trim();
export const API_BASE = rawApiBase.replace(/\/+$/, '');

const rawWsUrl = String(import.meta.env.VITE_WS_URL || '').trim();

export class ApiClientError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN', details = undefined } = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Convierte una URL relativa de /uploads en absoluta cuando el backend vive en otro origen.
 * Las URLs WebP absolutas se devuelven sin cambios.
 */
export function assetUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;
  if (url.startsWith('/')) return `${API_BASE}${url}`;
  return url;
}

export function buildWebSocketUrl({ token, role, game } = {}) {
  let base = rawWsUrl;
  if (!base) {
    if (API_BASE) {
      base = `${API_BASE.replace(/^http/i, 'ws')}/ws`;
    } else {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      base = `${protocol}//${window.location.host}/ws`;
    }
  }

  const url = new URL(base, window.location.origin);
  if (token) url.searchParams.set('token', token);
  if (role) url.searchParams.set('role', role);
  if (game) url.searchParams.set('game', game);
  return url.toString();
}

export function promoClickUrl(linkId, playerId) {
  const base = `${API_BASE}/api/promo/click/${encodeURIComponent(linkId)}`;
  return playerId ? `${base}?p=${encodeURIComponent(playerId)}` : base;
}

/**
 * Cliente HTTP uniforme. Desenvuelve { ok, data } y lanza ApiClientError con el mensaje del backend.
 */
export async function request(path, { method = 'GET', body, token, adminKey, headers = {}, signal } = {}) {
  const finalHeaders = { Accept: 'application/json', ...headers };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (adminKey) finalHeaders['x-admin-key'] = adminKey;

  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: finalHeaders,
      body: payload,
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiClientError(
      'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo otra vez.',
      { status: 0, code: 'NETWORK_ERROR' },
    );
  }

  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  if (!response.ok || !json?.ok) {
    throw new ApiClientError(
      json?.error?.message || `El servidor respondió con un error (${response.status}).`,
      {
        status: response.status,
        code: json?.error?.code || 'HTTP_ERROR',
        details: json?.error?.details,
      },
    );
  }

  return json.data;
}

export function uploadImage(path, { file, fields = {}, adminKey, method = 'PUT' }) {
  const form = new FormData();
  form.append('image', file);
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null) form.append(key, String(value));
  }
  return request(path, { method, body: form, adminKey });
}
