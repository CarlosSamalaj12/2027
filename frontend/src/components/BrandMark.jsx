import { assetUrl } from '../services/api.js';

const SIZES = {
  sm: 36,
  md: 52,
  lg: 84,
  xl: 112,
};

export function BrandMark({ logoUrl, name = 'Museo', size = 'md', className = '' }) {
  const pixels = SIZES[size] || SIZES.md;
  const letter = (name || 'M').trim().charAt(0).toUpperCase() || 'M';

  if (logoUrl) {
    return (
      <img
        src={assetUrl(logoUrl)}
        alt={`Logo de ${name}`}
        width={pixels}
        height={pixels}
        className={`shrink-0 rounded-full object-contain ${className}`}
        style={{ width: pixels, height: pixels }}
        loading="eager"
        decoding="async"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full border border-gold-500/60 bg-ink-900 font-display font-semibold text-gold-300 shadow-[inset_0_0_0_3px_rgba(12,21,18,0.9),inset_0_0_0_4px_rgba(226,192,125,0.35)] ${className}`}
      style={{ width: pixels, height: pixels, fontSize: pixels * 0.48 }}
    >
      {letter}
    </div>
  );
}
