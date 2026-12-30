import { badRequest } from '../utils/ApiError.js';

export function validateBody(parser) {
  return function validateBodyMiddleware(req, res, next) {
    try {
      req.validated = parser(req.body || {});
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireJsonObject(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return next(badRequest('El cuerpo de la solicitud debe ser un objeto JSON.'));
  }
  return next();
}
