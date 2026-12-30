import { memo } from 'react';

const SPARK_VECTORS = [
  { tx: '-34px', ty: '-26px', rot: '-35deg', delay: '0ms', scale: 1.05 },
  { tx: '34px', ty: '-24px', rot: '42deg', delay: '20ms', scale: 1.0 },
  { tx: '-40px', ty: '10px', rot: '-65deg', delay: '35ms', scale: 0.85 },
  { tx: '40px', ty: '12px', rot: '68deg', delay: '15ms', scale: 0.9 },
  { tx: '-18px', ty: '-42px', rot: '-18deg', delay: '10ms', scale: 0.95 },
  { tx: '20px', ty: '-40px', rot: '22deg', delay: '30ms', scale: 0.85 },
  { tx: '-24px', ty: '34px', rot: '-120deg', delay: '25ms', scale: 0.8 },
  { tx: '24px', ty: '32px', rot: '115deg', delay: '40ms', scale: 0.9 },
];

/**
 * Estallido ligero de chispas doradas champaña (100% GPU: transform + opacity).
 * Se posiciona en porcentaje relativo al contenedor padre (`position: relative`).
 */
export const SparkleBurst = memo(function SparkleBurst({
  xPct = 50,
  yPct = 50,
  compact = false,
}) {
  const vectors = compact ? SPARK_VECTORS.slice(0, 6) : SPARK_VECTORS;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute z-40"
      style={{ left: `${xPct}%`, top: `${yPct}%` }}
    >
      <span className={`gala-halo-ring ${compact ? 'gala-halo-ring--sm' : ''}`} />
      {vectors.map((vec, idx) => (
        <span
          key={idx}
          className="gala-spark"
          style={{
            '--tx': compact ? `calc(${vec.tx} * 0.72)` : vec.tx,
            '--ty': compact ? `calc(${vec.ty} * 0.72)` : vec.ty,
            '--rot': vec.rot,
            '--delay': vec.delay,
            '--s': vec.scale,
          }}
        />
      ))}
    </span>
  );
});

/**
 * Micro-badge flotante de acierto o racha ("+1", "¡Pareja!", "¡Racha ×3!").
 */
export const FloatingCallout = memo(function FloatingCallout({
  text,
  xPct = 50,
  yPct = 44,
  highlight = false,
}) {
  if (!text) return null;
  return (
    <span
      aria-hidden="true"
      className={`gala-callout pointer-events-none absolute z-50 whitespace-nowrap rounded-full border px-3 py-1 font-display text-sm font-bold tracking-[0.04em] shadow-xl sm:text-base ${
        highlight
          ? 'border-gold-200/90 bg-gradient-to-r from-gold-300 via-gold-200 to-gold-400 text-ink-950 shadow-[0_10px_28px_-6px_rgba(240,216,158,0.85)]'
          : 'border-gold-300/65 bg-ink-950/90 text-gold-100 shadow-[0_10px_24px_-8px_rgba(2,8,24,0.9)]'
      }`}
      style={{ left: `${xPct}%`, top: `${yPct}%` }}
    >
      {text}
    </span>
  );
});
