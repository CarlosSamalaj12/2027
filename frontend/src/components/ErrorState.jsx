import { AlertTriangle, RotateCw } from 'lucide-react';

export function ErrorState({
  title = 'Algo se interrumpió',
  message = 'No pudimos cargar esta sección.',
  onRetry,
  retryLabel = 'Reintentar',
  fullScreen = true,
  className = '',
  children,
}) {
  return (
    <div
      className={`${
        fullScreen ? 'min-h-[100dvh]' : 'min-h-[240px]'
      } museum-bg flex items-center justify-center px-5 py-10 ${className}`}
      role="alert"
    >
      <div className="glass-panel w-full max-w-md rounded-3xl p-7 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-danger/30 bg-danger/10 text-danger">
          <AlertTriangle size={24} aria-hidden="true" />
        </div>
        <h2 className="font-display text-3xl font-semibold text-cream-50">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-cream-300">{message}</p>
        {onRetry ? (
          <button type="button" onClick={onRetry} className="btn-primary mt-6 w-full sm:w-auto">
            <RotateCw size={17} aria-hidden="true" />
            {retryLabel}
          </button>
        ) : null}
        {children ? <div className="mt-3">{children}</div> : null}
      </div>
    </div>
  );
}
