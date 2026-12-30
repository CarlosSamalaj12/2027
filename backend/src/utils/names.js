export function cleanDisplayText(value) {
  return String(value || '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * "Ana García" -> "Ana G." para la tabla pública.
 */
export function displayName(nombre, apellido) {
  const first = cleanDisplayText(nombre).split(' ')[0] || 'Invitado';
  const initial = cleanDisplayText(apellido).charAt(0).toUpperCase();
  return initial ? `${first} ${initial}.` : first;
}

export function publicPlayer(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    apellido: row.apellido,
    displayName: displayName(row.nombre, row.apellido),
  };
}
