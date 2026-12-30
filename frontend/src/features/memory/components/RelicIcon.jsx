/**
 * 12 iconos SVG limpios con temática de museo para las cartas de Memoria.
 */
export function RelicIcon({ id, className = 'h-8 w-8' }) {
  switch (id) {
    case 0: // Corona Real
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 25L7.5 11L13.5 17L18 9L22.5 17L28.5 11L31 25H5Z" fill="currentColor" fillOpacity="0.16" />
          <line x1="6" y1="28.5" x2="30" y2="28.5" />
          <circle cx="18" cy="7.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case 1: // Ánfora
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 7H22M15 7V11C11 13 10 18 12 24L13.5 29H22.5L24 24C26 18 25 13 21 11V7" fill="currentColor" fillOpacity="0.14" />
          <path d="M13 12C9 12 8.5 16 11.5 18M23 12C27 12 27.5 16 24.5 18" />
          <line x1="12" y1="20" x2="24" y2="20" />
        </svg>
      );
    case 2: // Lienzo / Cuadro
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="6" y="7" width="24" height="22" rx="2" fill="currentColor" fillOpacity="0.12" />
          <rect x="10" y="11" width="16" height="14" />
          <path d="M10.5 22L15 17.5L18.5 21L21.5 18L25.5 22" />
          <circle cx="14.5" cy="14.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case 3: // Llave de Oro
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12.5" cy="18" r="5.5" fill="currentColor" fillOpacity="0.16" />
          <circle cx="12.5" cy="18" r="2" />
          <path d="M18 18H30M26 18V22M29.5 18V21" />
        </svg>
      );
    case 4: // Reloj de Arena
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="10" y1="6.5" x2="26" y2="6.5" />
          <line x1="10" y1="29.5" x2="26" y2="29.5" />
          <path d="M12 6.5V11C12 14.5 18 16.5 18 18C18 19.5 12 21.5 12 25V29.5" />
          <path d="M24 6.5V11C24 14.5 18 16.5 18 18C18 19.5 24 21.5 24 25V29.5" />
          <path d="M14 26.5H22L18 22.5L14 26.5Z" fill="currentColor" fillOpacity="0.24" />
        </svg>
      );
    case 5: // Gema Imperial
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M11 8H25L30 15L18 29L6 15L11 8Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M6 15H30M11 8L14 15L18 29L22 15L25 8" />
        </svg>
      );
    case 6: // Templo Clásico
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 13L18 6L30 13H6Z" fill="currentColor" fillOpacity="0.16" />
          <line x1="10" y1="16" x2="10" y2="26" />
          <line x1="15.3" y1="16" x2="15.3" y2="26" />
          <line x1="20.7" y1="16" x2="20.7" y2="26" />
          <line x1="26" y1="16" x2="26" y2="26" />
          <line x1="6" y1="26" x2="30" y2="26" />
          <line x1="4.5" y1="29.5" x2="31.5" y2="29.5" />
        </svg>
      );
    case 7: // Lámpara de Galería
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 14C12 10.5 14.7 8 18 8C21.3 8 24 10.5 24 14L26 20H10L12 14Z" fill="currentColor" fillOpacity="0.16" />
          <line x1="18" y1="20" x2="18" y2="28" />
          <line x1="12.5" y1="28.5" x2="23.5" y2="28.5" />
          <line x1="18" y1="5" x2="18" y2="8" />
        </svg>
      );
    case 8: // Pergamino
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 8H24C26 8 27.5 9.5 27.5 11.5C27.5 13.5 26 15 24 15H12V25.5C12 27.5 10.5 29 8.5 29C6.5 29 5.5 27.5 5.5 25.5V11.5C5.5 9.5 7.5 8 10 8Z" fill="currentColor" fillOpacity="0.14" />
          <path d="M12 15V26.5C12 28 13 29 14.5 29H25.5C27 29 28.5 27.8 28.5 26V13" />
          <line x1="16" y1="19" x2="24" y2="19" />
          <line x1="16" y1="23" x2="22" y2="23" />
        </svg>
      );
    case 9: // Violín / Nota clásica
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 25V10L27 7.5V22" />
          <circle cx="11" cy="25.5" r="3.2" fill="currentColor" fillOpacity="0.2" />
          <circle cx="24" cy="22.5" r="3.2" fill="currentColor" fillOpacity="0.2" />
          <line x1="14" y1="14.5" x2="27" y2="12" />
        </svg>
      );
    case 10: // Máscara Teatral
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 10C12 8 24 8 28 10V18C28 24 23.5 28.5 18 29.5C12.5 28.5 8 24 8 18V10Z" fill="currentColor" fillOpacity="0.14" />
          <path d="M12.5 16C13.5 15 15 15 16 16M20 16C21 15 22.5 15 23.5 16" />
          <path d="M13.5 21.5C15.5 24 20.5 24 22.5 21.5" />
        </svg>
      );
    default: // Brújula
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="18" cy="18" r="11" fill="currentColor" fillOpacity="0.12" />
          <polygon points="15,15 23.5,12.5 21,21 12.5,23.5" fill="currentColor" fillOpacity="0.24" />
          <circle cx="18" cy="18" r="1.4" fill="currentColor" />
        </svg>
      );
  }
}
