/**
 * Fondo y estructura común de las vistas públicas de museo.
 */
export function GalleryLayout({ header, footer, children, className = '' }) {
  return (
    <div className={`museum-bg museum-grid relative flex min-h-[100dvh] flex-col overflow-x-hidden ${className}`}>
      {header}
      <main className="relative z-10 flex flex-1 flex-col">{children}</main>
      {footer}
    </div>
  );
}
