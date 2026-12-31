import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

/**
 * Renderiza un código QR nítido 100% offline (canvas) con zona tranquila blanca
 * para escaneo inmediato desde cámaras de iPhone y Android.
 */
export function QrCodeBox({
  value,
  size = 220,
  margin = 2,
  darkColor = '#091328',
  lightColor = '#fcfaf5',
  className = '',
}) {
  const canvasRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;
    let cancelled = false;
    setFailed(false);

    QRCode.toCanvas(canvas, value, {
      width: size,
      margin,
      errorCorrectionLevel: 'M',
      color: { dark: darkColor, light: lightColor },
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });

    return () => {
      cancelled = true;
    };
  }, [value, size, margin, darkColor, lightColor]);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl bg-cream-50 p-4 text-center text-xs font-semibold text-ink-900 ${className}`}
        style={{ width: size, height: size }}
      >
        No se pudo generar el QR
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-label={`Código QR para ${value}`}
      className={`block rounded-xl bg-[#fcfaf5] ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

function triggerDownload(dataUrl, filename) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Descarga el QR limpio en alta resolución (1000×1000 PNG) listo para incrustar en diseños.
 */
export async function downloadPlainQrPng({ url, filename = 'qr-museo-acceso.png' }) {
  const dataUrl = await QRCode.toDataURL(url, {
    width: 1000,
    margin: 3,
    errorCorrectionLevel: 'H',
    color: { dark: '#091328', light: '#ffffff' },
  });
  triggerDownload(dataUrl, filename);
}

/**
 * Genera y descarga una tarjeta de gala lista para imprimir o enviar por WhatsApp (1200×1600 PNG)
 * con la temática Azul Noche Real & Oro Champaña.
 */
export async function downloadGalaPosterPng({
  url,
  eventName = 'La Noche del Museo',
  eventSubtitle = 'Hotel Jardines del Lago',
  roomLabel = 'Escanea para registrarte y jugar',
  filename = 'tarjeta-qr-gala-museo.png',
}) {
  const W = 1200;
  const H = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Fondo Azul Noche Real con halo cálido champaña
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#091328');
  bg.addColorStop(0.48, '#112347');
  bg.addColorStop(1, '#071021');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, 260, 40, W / 2, 260, 560);
  glow.addColorStop(0, 'rgba(240, 216, 158, 0.24)');
  glow.addColorStop(1, 'rgba(240, 216, 158, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Marco doble dorado de museo
  ctx.strokeStyle = 'rgba(235, 208, 146, 0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.strokeStyle = 'rgba(235, 208, 146, 0.26)';
  ctx.lineWidth = 2;
  ctx.strokeRect(66, 66, W - 132, H - 132);

  // Subtítulo del hotel
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e2be76';
  ctx.font = '700 28px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText(eventSubtitle.toUpperCase(), W / 2, 165);

  // Línea dorada
  const lineGrad = ctx.createLinearGradient(320, 0, 880, 0);
  lineGrad.addColorStop(0, 'rgba(235, 208, 146, 0)');
  lineGrad.addColorStop(0.5, 'rgba(240, 216, 158, 0.85)');
  lineGrad.addColorStop(1, 'rgba(235, 208, 146, 0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(320, 195, 560, 2);

  // Título principal
  ctx.fillStyle = '#fcfaf5';
  ctx.font = '700 72px Georgia, "Times New Roman", serif';
  ctx.fillText(eventName, W / 2, 290, W - 180);

  // Instrucción clara
  ctx.fillStyle = '#e7decb';
  ctx.font = '600 32px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText(roomLabel, W / 2, 355, W - 200);

  // Tarjeta blanca enmarcada para el QR
  const qrBoxSize = 760;
  const qrX = (W - qrBoxSize) / 2;
  const qrY = 430;

  ctx.fillStyle = '#faf0d4';
  ctx.beginPath();
  ctx.roundRect(qrX - 18, qrY - 18, qrBoxSize + 36, qrBoxSize + 36, 40);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 28);
  ctx.fill();

  // Dibujar QR de alta corrección en canvas temporal y copiarlo
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, url, {
    width: qrBoxSize - 56,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: { dark: '#091328', light: '#ffffff' },
  });
  ctx.drawImage(qrCanvas, qrX + 28, qrY + 28);

  // Pasos rápidos debajo del QR
  ctx.fillStyle = '#f0d89e';
  ctx.font = '700 30px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText('1. Escanea con tu cámara   ·   2. Escribe tu nombre   ·   3. ¡A jugar!', W / 2, 1300, W - 160);

  // URL visible debajo para quienes prefieran escribirla
  ctx.fillStyle = 'rgba(231, 222, 203, 0.88)';
  ctx.font = '600 28px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText(url.replace(/^https?:\/\//i, ''), W / 2, 1385, W - 180);

  ctx.fillStyle = 'rgba(226, 190, 118, 0.72)';
  ctx.font = '600 22px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText('ROMPECABEZAS  ·  MEMORIA  ·  SOPA DE LETRAS', W / 2, 1465);

  triggerDownload(canvas.toDataURL('image/png'), filename);
}
