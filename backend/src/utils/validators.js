import { badRequest } from './ApiError.js';
import { cleanDisplayText } from './names.js';
import { resolveGrid } from './grid.js';

const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u;

function text(value, label, { min = 1, max = 120, required = true } = {}) {
  if (value === undefined || value === null) {
    if (!required) return '';
    throw badRequest(`${label} es obligatorio.`);
  }
  if (typeof value !== 'string') throw badRequest(`${label} debe ser texto.`);
  const cleaned = cleanDisplayText(value);
  if (!cleaned) {
    if (!required) return '';
    throw badRequest(`${label} es obligatorio.`);
  }
  if (cleaned.length < min || cleaned.length > max) {
    throw badRequest(`${label} debe tener entre ${min} y ${max} caracteres.`);
  }
  return cleaned;
}

function personName(value, label) {
  const cleaned = text(value, label, { min: 2, max: 40 });
  if (!NAME_PATTERN.test(cleaned)) {
    throw badRequest(`${label} solo puede incluir letras, espacios, apóstrofes, puntos y guiones.`);
  }
  return cleaned;
}

export function externalUrl(value, label = 'El enlace') {
  const cleaned = text(value, label, { min: 8, max: 500 });
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw badRequest(`${label} debe ser una URL válida que empiece por http:// o https://.`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw badRequest(`${label} debe usar http:// o https://.`);
  }
  return parsed.toString();
}

export function parseRegisterBody(body = {}) {
  return {
    nombre: personName(body.nombre, 'El nombre'),
    apellido: personName(body.apellido, 'El apellido'),
  };
}

export function parseAdminConfigBody(body = {}) {
  const rawLinks = body.promoLinks ?? body.links ?? [];
  if (!Array.isArray(rawLinks)) throw badRequest('promoLinks debe ser una lista.');
  if (rawLinks.length > 8) throw badRequest('Puedes configurar como máximo 8 enlaces promocionales.');

  const links = rawLinks.map((link, index) => {
    if (!link || typeof link !== 'object' || Array.isArray(link)) {
      throw badRequest(`El enlace ${index + 1} no es válido.`);
    }
    const id = typeof link.id === 'string' && /^[a-zA-Z0-9_-]{1,60}$/.test(link.id) ? link.id : undefined;
    return {
      id,
      label: text(link.label, `El título del enlace ${index + 1}`, { min: 2, max: 40 }),
      description: text(link.description, `La descripción del enlace ${index + 1}`, { min: 0, max: 100, required: false }),
      url: externalUrl(link.url, `La URL del enlace ${index + 1}`),
    };
  });

  return {
    eventName: text(body.eventName, 'El nombre del evento', { min: 2, max: 60 }),
    eventSubtitle: text(body.eventSubtitle, 'El subtítulo del evento', { min: 0, max: 120, required: false }),
    promoTitle: text(body.promoTitle, 'El título promocional', { min: 2, max: 80 }),
    promoText: text(body.promoText, 'El texto promocional', { min: 0, max: 400, required: false }),
    promoLinks: links,
  };
}

export function parseTargetBody(body = {}) {
  const target = Number(body.targetPuzzles);
  if (!Number.isInteger(target) || target < 1) {
    throw badRequest('targetPuzzles debe ser un número entero mayor o igual a 1.');
  }
  if (target > 50) throw badRequest('targetPuzzles no puede superar 50.');
  return target;
}

export function parsePuzzleFields(body = {}, { requireTitle = true } = {}) {
  const result = {};
  if (requireTitle || body.title !== undefined) {
    result.title = text(body.title, 'El título de la obra', { min: 2, max: 60 });
  }

  const hasGridInput =
    body.pieces !== undefined ||
    body.cols !== undefined ||
    body.rows !== undefined;

  if (hasGridInput) {
    const grid = resolveGrid({ pieces: body.pieces, cols: body.cols, rows: body.rows });
    if (!grid) {
      throw badRequest('La cuadrícula no es válida. Usa 9, 16, 25 o 36 piezas, o columnas y filas entre 2 y 8.');
    }
    result.cols = grid.cols;
    result.rows = grid.rows;
    result.pieceCount = grid.pieceCount;
  }

  return result;
}

export function parseSnapBody(body = {}) {
  const puzzleIndex = Number(body.puzzleIndex);
  const pieceIndex = Number(body.pieceIndex);
  if (!Number.isInteger(puzzleIndex) || puzzleIndex < 0) {
    throw badRequest('puzzleIndex no es válido.');
  }
  if (!Number.isInteger(pieceIndex) || pieceIndex < 0) {
    throw badRequest('pieceIndex no es válido.');
  }
  const rawReqId = body.reqId;
  const reqId =
    typeof rawReqId === 'string' || typeof rawReqId === 'number'
      ? String(rawReqId).slice(0, 60)
      : null;
  return { puzzleIndex, pieceIndex, reqId };
}

export function parsePlayerId(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^[a-zA-Z0-9-]{1,64}$/.test(trimmed) ? trimmed : null;
}
