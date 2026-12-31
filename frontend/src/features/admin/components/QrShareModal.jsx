import { useMemo, useState } from 'react';
import { Check, Copy, Download, ImageDown, QrCode } from 'lucide-react';
import { Modal } from '../../../components/Modal.jsx';
import {
  QrCodeBox,
  downloadGalaPosterPng,
  downloadPlainQrPng,
} from '../../../components/QrCodeBox.jsx';

const DESTINATIONS = [
  { key: 'home', path: '/', label: 'Menú Principal (Registro)', posterNote: 'Escanea para registrarte y elegir sala' },
  { key: 'puzzle', path: '/play', label: 'Sala I · Rompecabezas', posterNote: 'Escanea para entrar a Rompecabezas' },
  { key: 'memory', path: '/memory', label: 'Sala II · Memoria', posterNote: 'Escanea para entrar a Memoria' },
  { key: 'wordsearch', path: '/wordsearch', label: 'Sala III · Sopa de Letras', posterNote: 'Escanea para entrar a Sopa de Letras' },
];

/**
 * Modal de código QR en el panel de anfitrión: permite elegir destino, editar dominio
 * (útil si se genera desde local), copiar enlace o descargar PNG / tarjeta de gala imprimible.
 */
export function QrShareModal({ open, onClose, eventName, eventSubtitle }) {
  const defaultOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const [baseUrl, setBaseUrl] = useState(defaultOrigin);
  const [destKey, setDestKey] = useState('home');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(null);

  const destination = DESTINATIONS.find((d) => d.key === destKey) || DESTINATIONS[0];

  const finalUrl = useMemo(() => {
    const cleaned = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (!cleaned) return defaultOrigin;
    const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    return destination.path === '/' ? withProtocol : `${withProtocol}${destination.path}`;
  }, [baseUrl, defaultOrigin, destination.path]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(finalUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback silencioso si el navegador bloquea portapapeles.
    }
  };

  const handleDownloadPoster = async () => {
    setDownloading('poster');
    try {
      await downloadGalaPosterPng({
        url: finalUrl,
        eventName: eventName || 'La Noche del Museo',
        eventSubtitle: eventSubtitle || 'Hotel Jardines del Lago',
        roomLabel: destination.posterNote,
        filename: `tarjeta-qr-${destination.key}.png`,
      });
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPlain = async () => {
    setDownloading('plain');
    try {
      await downloadPlainQrPng({
        url: finalUrl,
        filename: `qr-${destination.key}.png`,
      });
    } finally {
      setDownloading(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="qr-share-modal-title"
      className="glass-panel max-w-lg rounded-[26px] p-5 sm:p-7"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-gold-300/50 bg-gold-500/15 text-gold-200">
          <QrCode size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="eyebrow">Acceso para invitados</p>
          <h2 id="qr-share-modal-title" className="mt-0.5 font-display text-2xl font-semibold text-cream-50">
            Código QR del evento
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-cream-300">
            Compártelo por WhatsApp, proyéctalo o imprímelo para las mesas. Al escanearlo los invitados se registran y entran directo.
          </p>
        </div>
      </div>

      {/* Destino rápido */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {DESTINATIONS.map((item) => {
          const active = destKey === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setDestKey(item.key)}
              aria-pressed={active}
              className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                active
                  ? 'border-gold-300/80 bg-gold-500/20 text-gold-100'
                  : 'border-cream-50/12 bg-ink-950/60 text-cream-300 hover:border-gold-400/40'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Vista previa del QR */}
      <div className="mt-4 flex flex-col items-center rounded-2xl border border-gold-400/30 bg-ink-950/60 px-4 py-5">
        <div className="rounded-2xl border-2 border-gold-300/70 bg-white p-2.5 shadow-[0_18px_40px_-14px_rgba(235,208,146,0.45)]">
          <QrCodeBox value={finalUrl} size={216} />
        </div>
        <p className="mt-3 max-w-full break-all text-center text-xs font-semibold text-gold-200">
          {finalUrl}
        </p>
      </div>

      {/* Campo de URL editable (útil si se abre desde localhost pero quieres generar el QR del dominio real) */}
      <div className="mt-4">
        <label htmlFor="qr-base-url" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.16em] text-cream-400">
          Dominio / URL base del evento
        </label>
        <div className="flex gap-2">
          <input
            id="qr-base-url"
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://tu-dominio.com"
            className="field !min-h-[40px] !py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="btn-secondary !min-h-[40px] shrink-0 !px-3.5 !text-xs"
          >
            {copied ? <Check size={14} className="text-success" aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
      </div>

      {/* Acciones de descarga */}
      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          disabled={Boolean(downloading)}
          onClick={handleDownloadPoster}
          className="btn-primary flex-1 !min-h-[46px] !text-xs sm:!text-sm"
        >
          <ImageDown size={16} aria-hidden="true" />
          {downloading === 'poster' ? 'Generando tarjeta…' : 'Descargar tarjeta de gala (PNG)'}
        </button>
        <button
          type="button"
          disabled={Boolean(downloading)}
          onClick={handleDownloadPlain}
          className="btn-secondary !min-h-[46px] !px-4 !text-xs sm:!text-sm"
        >
          <Download size={15} aria-hidden="true" />
          {downloading === 'plain' ? 'Descargando…' : 'Solo QR (PNG)'}
        </button>
      </div>
    </Modal>
  );
}
