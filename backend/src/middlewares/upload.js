import multer from 'multer';
import { env } from '../config/env.js';
import { badRequest, unsupportedMedia } from '../utils/ApiError.js';
import { ALLOWED_INPUT_MIME } from '../services/image.service.js';

const allowed = new Set(ALLOWED_INPUT_MIME);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadBytes,
    files: 1,
    fields: 12,
    fieldSize: 4096,
  },
  fileFilter(req, file, callback) {
    const mime = String(file.mimetype || '').toLowerCase();
    if (!allowed.has(mime)) {
      callback(unsupportedMedia('Formato no permitido. Sube una imagen JPG, PNG, WebP o AVIF.'));
      return;
    }
    callback(null, true);
  },
});

/**
 * Recibe un único archivo en el campo "image". El archivo queda en memoria:
 * nunca se escribe el original, solo el WebP resultante.
 */
export function singleImage(req, res, next) {
  upload.single('image')(req, res, (error) => {
    if (error) return next(error);
    return next();
  });
}

const uploadMulti = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadBytes,
    files: 12,
    fields: 12,
    fieldSize: 4096,
  },
  fileFilter(req, file, callback) {
    const mime = String(file.mimetype || '').toLowerCase();
    if (!allowed.has(mime)) {
      callback(unsupportedMedia('Formato no permitido. Sube imágenes JPG, PNG, WebP o AVIF.'));
      return;
    }
    callback(null, true);
  },
});

export function requireImage(req, res, next) {
  if (!req.file) {
    return next(badRequest('Debes seleccionar una imagen en el campo "image".'));
  }
  return next();
}

export function multipleImages(req, res, next) {
  uploadMulti.array('images', 12)(req, res, (error) => {
    if (error) return next(error);
    return next();
  });
}

export function requireMultipleImages(req, res, next) {
  if (!Array.isArray(req.files) || req.files.length === 0) {
    return next(badRequest('Debes seleccionar al menos una imagen en el campo "images".'));
  }
  return next();
}
