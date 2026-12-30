import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: { code: 'NOT_FOUND', message: 'La ruta solicitada no existe.' },
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    });
    return;
  }

  // Errores de multer (tamaño, cantidad máxima, campo inesperado, etc.).
  if (error?.name === 'MulterError') {
    const isSize = error.code === 'LIMIT_FILE_SIZE';
    const isCount = error.code === 'LIMIT_FILE_COUNT';
    res.status(isSize ? 413 : 400).json({
      ok: false,
      error: {
        code: isSize ? 'PAYLOAD_TOO_LARGE' : 'UPLOAD_ERROR',
        message: isSize
          ? `La imagen supera el máximo de ${Math.round(env.maxUploadBytes / (1024 * 1024))} MB.`
          : isCount
            ? 'Superaste el número máximo de imágenes permitidas por subida.'
            : 'No se pudo procesar el archivo subido. Verifica el formato e inténtalo de nuevo.',
      },
    });
    return;
  }

  // JSON mal formado.
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    res.status(400).json({
      ok: false,
      error: { code: 'INVALID_JSON', message: 'El cuerpo JSON no es válido.' },
    });
    return;
  }

  console.error('[error]', req.method, req.originalUrl, error);
  res.status(500).json({
    ok: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
      ...(!env.isProduction && error?.message ? { details: error.message } : {}),
    },
  });
}
