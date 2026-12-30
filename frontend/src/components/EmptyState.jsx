export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-gold-500/25 bg-ink-900/40 px-6 py-10 text-center ${className}`}
    >
      {Icon ? (
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-gold-500/25 bg-ink-950/60 text-gold-400">
          <Icon size={24} aria-hidden="true" />
        </div>
      ) : null}
      <div className="space-y-1.5">
        <h3 className="font-display text-2xl font-semibold text-cream-50">{title}</h3>
        {description ? <p className="mx-auto max-w-sm text-sm leading-relaxed text-cream-300">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
