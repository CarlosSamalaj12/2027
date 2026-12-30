/**
 * Sonidos suaves generados con Web Audio API (sin archivos ni dependencias externas).
 */

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, { duration = 0.11, type = 'sine', gain = 0.06, delay = 0 } = {}) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  vol.gain.setValueAtTime(0.0001, start);
  vol.gain.exponentialRampToValueAtTime(gain, start + 0.015);
  vol.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playFlipSound(muted) {
  if (muted) return;
  playTone(440, { duration: 0.07, type: 'triangle', gain: 0.04 });
}

export function playMatchSound(muted) {
  if (muted) return;
  playTone(523.25, { duration: 0.12, type: 'sine', gain: 0.06, delay: 0 });
  playTone(659.25, { duration: 0.16, type: 'sine', gain: 0.06, delay: 0.08 });
}

export function playMismatchSound(muted) {
  if (muted) return;
  playTone(260, { duration: 0.11, type: 'sine', gain: 0.045, delay: 0 });
  playTone(215, { duration: 0.14, type: 'sine', gain: 0.04, delay: 0.09 });
}

export function playSelectSound(muted) {
  if (muted) return;
  playTone(360, { duration: 0.05, type: 'triangle', gain: 0.032 });
}

export function playSnapSound(muted, streak = 1) {
  if (muted) return;
  const step = Math.min(Math.max(1, streak) - 1, 6);
  const semitoneRatio = Math.pow(2, step / 12);
  playTone(460 * semitoneRatio, { duration: 0.075, type: 'triangle', gain: 0.05, delay: 0 });
  playTone(690 * semitoneRatio, { duration: 0.13, type: 'sine', gain: 0.055, delay: 0.045 });
}

export function playArtworkCompleteSound(muted) {
  if (muted) return;
  playTone(523.25, { duration: 0.14, type: 'sine', gain: 0.065, delay: 0 });
  playTone(659.25, { duration: 0.16, type: 'sine', gain: 0.065, delay: 0.09 });
  playTone(783.99, { duration: 0.22, type: 'triangle', gain: 0.07, delay: 0.18 });
}

export function playWinSound(muted) {
  if (muted) return;
  playTone(523.25, { duration: 0.14, type: 'sine', gain: 0.07, delay: 0 });
  playTone(659.25, { duration: 0.14, type: 'sine', gain: 0.07, delay: 0.11 });
  playTone(783.99, { duration: 0.16, type: 'sine', gain: 0.07, delay: 0.22 });
  playTone(1046.5, { duration: 0.28, type: 'triangle', gain: 0.075, delay: 0.34 });
}
