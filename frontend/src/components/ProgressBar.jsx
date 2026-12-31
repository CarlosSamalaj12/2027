export function ProgressBar({ value = 0, className = '', heightClass = 'h-1.5', label, shimmer = true }) {
  const percent = Math.min(100, Math.max(0, Number(value) || 0));
  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-cream-50/10 ${heightClass} ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-label={label || 'Progreso'}
    >
      <div
        className={`h-full rounded-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-200 transition-[width] duration-500 ease-out ${
          shimmer && percent > 0 ? 'bar-gold-shimmer' : ''
        }`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
