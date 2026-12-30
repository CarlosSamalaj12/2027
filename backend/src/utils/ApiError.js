export class ApiError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message, code = 'VALIDATION_ERROR', details) {
  return new ApiError(400, code, message, details);
}

export function notFound(message = 'Recurso no encontrado.') {
  return new ApiError(404, 'NOT_FOUND', message);
}

export function unauthorized(message = 'Sesión no válida.') {
  return new ApiError(401, 'UNAUTHORIZED', message);
}

export function forbidden(message = 'No tienes permiso para esta acción.') {
  return new ApiError(403, 'FORBIDDEN', message);
}

export function conflict(message, code = 'CONFLICT') {
  return new ApiError(409, code, message);
}

export function payloadTooLarge(message = 'El archivo supera el tamaño máximo permitido.') {
  return new ApiError(413, 'PAYLOAD_TOO_LARGE', message);
}

export function unsupportedMedia(message = 'Formato de archivo no permitido.') {
  return new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', message);
}
