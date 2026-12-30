import sharp from 'sharp';
import { ApiError, unsupportedMedia } from '../utils/ApiError.js';
import { createId } from '../utils/crypto.js';
import { deleteObject, resolvePublicUrl, saveObject } from './storage.service.js';

export const ALLOWED_INPUT_MIME = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const EXPECTED_FORMATS = Object.freeze({
  'image/jpeg': ['jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'image/avif': ['avif'],
});

/**
 * Perfiles de salida. Todos terminan en WebP; nunca se guarda el archivo original.
 */
export const IMAGE_PROFILES = Object.freeze({
  logo: {
    folder: 'branding',
    prefix: 'logo',
    maxWidth: 512,
    maxHeight: 512,
    quality: 90,
    alphaQuality: 100,
    label: 'logo',
  },
  puzzle: {
    folder: 'puzzles',
    prefix: 'puzzle',
    maxWidth: 1200,
    maxHeight: 1200,
    quality: 84,
    alphaQuality: 90,
    label: 'rompecabezas',
  },
  promo: {
    folder: 'promo',
    prefix: 'promo',
    maxWidth: 1080,
    maxHeight: 1080,
    quality: 84,
    alphaQuality: 90,
    label: 'banner promocional',
  },
  memory: {
    folder: 'memory',
    prefix: 'card',
    maxWidth: 600,
    maxHeight: 800,
    fit: 'cover',
    position: 'attention',
    quality: 82,
    alphaQuality: 90,
    label: 'tarjeta de memoria',
  },
});

function actualFormat(meta) {
  if (meta.format === 'avif') return 'avif';
  if (meta.format === 'heif' && ['av1', 'avif'].includes(meta.compression)) return 'avif';
  return meta.format;
}

export async function convertToWebp(buffer, kind, declaredMime) {
  const profile = IMAGE_PROFILES[kind];
  if (!profile) throw new ApiError(400, 'INVALID_IMAGE_KIND', 'Tipo de imagen no válido.');
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ApiError(422, 'INVALID_IMAGE', 'El archivo está vacío o no se pudo leer.');
  }

  const mime = String(declaredMime || '').toLowerCase();
  const expected = EXPECTED_FORMATS[mime];
  if (!expected) {
    throw unsupportedMedia('Solo se aceptan imágenes JPG, PNG, WebP o AVIF.');
  }

  try {
    const image = sharp(buffer, {
      limitInputPixels: 40_000_000,
      failOn: 'error',
      animated: false,
    });
    const meta = await image.metadata();
    const format = actualFormat(meta);

    if (!meta.width || !meta.height || !expected.includes(format)) {
      throw unsupportedMedia('El contenido del archivo no coincide con un formato JPG, PNG, WebP o AVIF válido.');
    }

    // rotate() sin ángulo aplica la orientación EXIF. No se aplana el canal alfa: el logo conserva transparencia.
    const { data, info } = await sharp(buffer, {
      limitInputPixels: 40_000_000,
      failOn: 'error',
      animated: false,
    })
      .rotate()
      .resize({
        width: profile.maxWidth,
        height: profile.maxHeight,
        fit: profile.fit || 'inside',
        position: profile.position,
        withoutEnlargement: profile.fit === 'cover' ? false : true,
      })
      .webp({
        quality: profile.quality,
        alphaQuality: profile.alphaQuality,
        effort: 4,
      })
      .toBuffer({ resolveWithObject: true });

    if (!data?.length || info.format !== 'webp') {
      throw new ApiError(422, 'INVALID_IMAGE', 'No se pudo convertir la imagen a WebP.');
    }

    return {
      buffer: data,
      width: info.width,
      height: info.height,
      sizeBytes: info.size,
      format: 'webp',
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(422, 'INVALID_IMAGE', 'No pudimos leer la imagen. Verifica que el archivo no esté dañado.');
  }
}

/**
 * Convierte a WebP, guarda el resultado y devuelve la URL pública .webp.
 */
export async function createImageAsset(buffer, declaredMime, kind) {
  const profile = IMAGE_PROFILES[kind];
  const converted = await convertToWebp(buffer, kind, declaredMime);
  const key = `${profile.folder}/${profile.prefix}-${createId()}.webp`;

  await saveObject(key, converted.buffer);

  return {
    key,
    url: resolvePublicUrl(key),
    width: converted.width,
    height: converted.height,
    sizeBytes: converted.sizeBytes,
    format: 'webp',
  };
}

export async function removeImageAsset(key) {
  await deleteObject(key);
}
