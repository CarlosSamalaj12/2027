import { getConfig, updateConfig } from '../models/config.model.js';
import { countAllClicks, countClicksByLink, logPromoClick } from '../models/promoClick.model.js';
import { ApiError, notFound } from '../utils/ApiError.js';
import { createId } from '../utils/crypto.js';
import { gameEvents } from '../utils/events.js';
import { createImageAsset, removeImageAsset } from './image.service.js';

function parseLinks(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (link) =>
        link &&
        typeof link === 'object' &&
        typeof link.id === 'string' &&
        typeof link.label === 'string' &&
        typeof link.url === 'string',
    );
  } catch {
    return [];
  }
}

function publicLinks(raw) {
  return parseLinks(raw).map((link) => ({
    id: link.id,
    label: link.label,
    description: link.description || '',
    url: link.url,
  }));
}

export function buildPublicBranding(configRow) {
  return {
    eventName: configRow.event_name,
    eventSubtitle: configRow.event_subtitle,
    logoUrl: configRow.logo_url || null,
  };
}

export function buildPublicPromo(configRow) {
  return {
    title: configRow.promo_title,
    text: configRow.promo_text,
    bannerUrl: configRow.promo_banner_url || null,
    links: publicLinks(configRow.promo_links),
  };
}

export function resolveRoundState(configRow) {
  const rawStatus = configRow?.round_status || 'waiting';
  const startsAt = configRow?.round_starts_at || null;
  const nowMs = Date.now();
  const serverNow = new Date(nowMs).toISOString();

  if (rawStatus === 'countdown' && startsAt) {
    const startMs = Date.parse(startsAt);
    const remainingMs = Number.isFinite(startMs) ? Math.max(0, startMs - nowMs) : 0;
    if (remainingMs > 0) {
      return {
        status: 'countdown',
        startsAt,
        remainingMs,
        serverNow,
      };
    }
    return {
      status: 'playing',
      startsAt,
      remainingMs: 0,
      serverNow,
    };
  }

  return {
    status: rawStatus === 'playing' ? 'playing' : 'waiting',
    startsAt,
    remainingMs: 0,
    serverNow,
  };
}

export async function getAdminConfig() {
  const row = await getConfig();
  const clickCounts = await countClicksByLink();

  return {
    eventName: row.event_name,
    eventSubtitle: row.event_subtitle,
    logoUrl: row.logo_url || null,
    promoTitle: row.promo_title,
    promoText: row.promo_text,
    promoBannerUrl: row.promo_banner_url || null,
    promoLinks: parseLinks(row.promo_links).map((link) => ({
      id: link.id,
      label: link.label,
      description: link.description || '',
      url: link.url,
      clicks: clickCounts.get(link.id) || 0,
    })),
    targetPuzzles: Number(row.target_puzzles || 0),
    winner: row.winner_player_id ? { playerId: row.winner_player_id, wonAt: row.won_at } : null,
    round: resolveRoundState(row),
    gameRevision: Number(row.game_revision || 1),
    updatedAt: row.updated_at,
  };
}

function emitConfigUpdated() {
  gameEvents.emit('config:updated');
}

export async function updateBrandingAndPromo(payload) {
  const current = await getConfig();
  const existing = parseLinks(current.promo_links);
  const existingIds = new Set(existing.map((link) => link.id));
  const usedIds = new Set();

  const nextLinks = payload.promoLinks.map((link) => {
    let id = link.id;
    if (!id || !existingIds.has(id) || usedIds.has(id)) {
      id = createId();
    }
    usedIds.add(id);
    return {
      id,
      label: link.label,
      description: link.description || '',
      url: link.url,
    };
  });

  await updateConfig({
    eventName: payload.eventName,
    eventSubtitle: payload.eventSubtitle || '',
    promoTitle: payload.promoTitle,
    promoText: payload.promoText || '',
    promoLinks: JSON.stringify(nextLinks),
  });

  emitConfigUpdated();
  return getAdminConfig();
}

export async function setLogoFromUpload(buffer, mime) {
  const current = await getConfig();
  const asset = await createImageAsset(buffer, mime, 'logo');
  try {
    await updateConfig({ logoUrl: asset.url, logoKey: asset.key });
  } catch (error) {
    await removeImageAsset(asset.key);
    throw error;
  }
  if (current.logo_key) await removeImageAsset(current.logo_key);
  emitConfigUpdated();
  return getAdminConfig();
}

export async function removeLogo() {
  const current = await getConfig();
  if (!current.logo_key && !current.logo_url) return getAdminConfig();
  await updateConfig({ logoUrl: null, logoKey: null });
  if (current.logo_key) await removeImageAsset(current.logo_key);
  emitConfigUpdated();
  return getAdminConfig();
}

export async function setPromoBannerFromUpload(buffer, mime) {
  const current = await getConfig();
  const asset = await createImageAsset(buffer, mime, 'promo');
  try {
    await updateConfig({ promoBannerUrl: asset.url, promoBannerKey: asset.key });
  } catch (error) {
    await removeImageAsset(asset.key);
    throw error;
  }
  if (current.promo_banner_key) await removeImageAsset(current.promo_banner_key);
  emitConfigUpdated();
  return getAdminConfig();
}

export async function removePromoBanner() {
  const current = await getConfig();
  if (!current.promo_banner_key && !current.promo_banner_url) return getAdminConfig();
  await updateConfig({ promoBannerUrl: null, promoBannerKey: null });
  if (current.promo_banner_key) await removeImageAsset(current.promo_banner_key);
  emitConfigUpdated();
  return getAdminConfig();
}

/**
 * Registra el clic y devuelve la URL externa configurada por el anfitrión.
 */
export async function trackPromoClick(linkId, playerId = null) {
  const current = await getConfig();
  const link = parseLinks(current.promo_links).find((item) => item.id === linkId);
  if (!link) throw notFound('El enlace promocional no existe o fue eliminado.');
  await logPromoClick({ linkId: link.id, playerId });
  return link.url;
}

export async function totalPromoClicks() {
  return countAllClicks();
}

export async function getConfigOrThrow() {
  const row = await getConfig();
  if (!row) throw new ApiError(500, 'CONFIG_MISSING', 'La configuración del evento no está inicializada.');
  return row;
}
