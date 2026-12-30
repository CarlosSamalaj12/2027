import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * Modal accesible y mobile-first: centrado, hoja inferior o pantalla completa.
 */
export function Modal({
  open,
  onClose,
  children,
  labelledBy,
  variant = 'center',
  className = '',
  overlayClassName = '',
  closeOnBackdrop = true,
  showClose = false,
  closeLabel = 'Cerrar',
}) {
  const panelRef = useRef(null);
  const fallbackId = useId();
  const titleId = labelledBy || fallbackId;

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = panel.querySelector(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      (focusable || panel).focus({ preventScroll: true });
    }, 30);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && onClose) {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const alignment =
    variant === 'sheet'
      ? 'items-end sm:items-center p-0 sm:p-4'
      : variant === 'celebration'
        ? 'items-center justify-center p-0'
        : 'items-center justify-center p-3 sm:p-6';

  const panelShape =
    variant === 'sheet'
      ? 'w-full sm:max-w-lg max-h-[88dvh] rounded-t-[28px] sm:rounded-[28px]'
      : variant === 'celebration'
        ? 'w-full h-full max-h-none rounded-none'
        : 'w-full max-w-lg max-h-[92dvh] rounded-[28px]';

  return createPortal(
    <div
      className={`fixed inset-0 z-[100] flex bg-ink-950/80 backdrop-blur-md ${alignment} ${overlayClassName}`}
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget && onClose) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative overflow-hidden bg-ink-800 outline-none ${panelShape} ${className}`}
      >
        {showClose && onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="absolute right-3 top-3 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-gold-500/25 bg-ink-950/70 text-cream-200 backdrop-blur transition hover:border-gold-400/60 hover:text-cream-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
          >
            <X size={20} aria-hidden="true" />
          </button>
        ) : null}
        {children}
      </div>
    </div>,
    document.body,
  );
}
