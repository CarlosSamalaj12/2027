export function LoadingScreen({ label = 'Preparando la galería…', fullScreen = true, className = '' }) {
  return (
    <div
      className={`${
        fullScreen ? 'min-h-[100dvh]' : 'min-h-[240px]'
      } museum-bg relative flex flex-col items-center justify-center gap-5 px-6 text-center ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border border-gold-500/20 border-t-gold-400 [animation-duration:1.2s]" />
        <span className="font-display text-3xl italic text-gold-300">M</span>
      </div>
      <p className="max-w-xs text-sm text-cream-300">{label}</p>
    </div>
  );
}
