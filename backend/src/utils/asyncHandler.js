/**
 * Envuelve controladores async para que Express 5 derive cualquier error al middleware central.
 */
export function asyncHandler(handler) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
