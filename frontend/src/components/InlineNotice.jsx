import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const STYLES = {
  success: {
    icon: CheckCircle2,
    box: 'border-success/30 bg-success/10 text-success',
    text: 'text-cream-100',
  },
  error: {
    icon: AlertCircle,
    box: 'border-danger/35 bg-danger/10 text-danger',
    text: 'text-cream-100',
  },
  info: {
    icon: Info,
    box: 'border-gold-500/30 bg-gold-500/10 text-gold-300',
    text: 'text-cream-100',
  },
};

export function InlineNotice({ type = 'info', children, onClose, className = '' }) {
  const style = STYLES[type] || STYLES.info;
  const Icon = style.icon;
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${style.box} ${className}`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className={`min-w-0 flex-1 leading-relaxed ${style.text}`}>{children}</div>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Descartar aviso"
          className="-mr-1 -mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-70 transition hover:bg-white/10 hover:opacity-100"
        >
          <X size={16} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
