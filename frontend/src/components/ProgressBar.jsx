export function ProgressBar({ value = 0, className = '', heightClass = 'h-1.5', label }) {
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
        className="h-full w-full origin-left rounded-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-200 transition-transform duration-500 ease-out"
        style={{ transform: `scaleX(${percent / 100})` }}
      />
    </div>
  );
}
