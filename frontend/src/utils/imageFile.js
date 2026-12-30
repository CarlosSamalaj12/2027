export const ALLOWED_IMAGE_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(value < 10 * 1024 ? 1 : 0)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Validación previa en cliente. El backend vuelve a validar MIME, tamaño y contenido real.
 * @returns {string} mensaje de error o cadena vacía si el archivo es aceptable.
 */
export function validateImageFile(file) {
  if (!file) return 'Selecciona una imagen.';
  if (!ALLOWED_IMAGE_TYPES.includes(String(file.type || '').toLowerCase())) {
    return 'Formato no permitido. Usa JPG, PNG, WebP o AVIF.';
  }
  if (file.size === 0) return 'El archivo está vacío.';
  if (file.size > MAX_IMAGE_BYTES) return 'La imagen supera el máximo de 8 MB.';
  return '';
}
