import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion.js';

const COLORS = ['#e2c07d', '#f8e9c8', '#c9a15a', '#c76b4a', '#5aa88f', '#f4ecdc', '#a67f41'];

/**
 * Confeti en Canvas con requestAnimationFrame. Se desactiva con prefers-reduced-motion.
 */
export function Confetti({ active = true, duration = 4200, className = '' }) {
  const canvasRef = useRef(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!active || reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = Math.round(Math.min(150, Math.max(70, (width * height) / 8500)));
    const particles = Array.from({ length: count }, (_, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const fromSide = index % 5 === 0;
      return {
        x: fromSide ? width / 2 + side * (width * 0.05) : Math.random() * width,
        y: fromSide ? height * 0.42 : -20 - Math.random() * height * 0.45,
        vx: fromSide ? side * (120 + Math.random() * 260) : (Math.random() - 0.5) * 120,
        vy: fromSide ? -(160 + Math.random() * 260) : 40 + Math.random() * 170,
        gravity: 300 + Math.random() * 140,
        drag: 0.992,
        size: 5 + Math.random() * 8,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        shape: Math.random() < 0.28 ? 'circle' : 'rect',
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 12,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 1.5 + Math.random() * 2.2,
      };
    });

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const drawFrame = (now) => {
      const elapsed = now - startTime;
      const dt = Math.min(0.034, (now - lastTime) / 1000);
      lastTime = now;
      const remaining = duration - elapsed;
      const fade = remaining < 700 ? Math.max(0, remaining / 700) : 1;

      ctx.clearRect(0, 0, width, height);

      for (const particle of particles) {
        particle.vy += particle.gravity * dt;
        particle.vx *= particle.drag;
        particle.vy *= particle.drag;
        particle.x += (particle.vx + Math.sin(now / 1000 * particle.swaySpeed + particle.sway) * 34) * dt;
        particle.y += particle.vy * dt;
        particle.rotation += particle.spin * dt;

        if (particle.y > height + 30 && elapsed > 500) continue;

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.rotation);
        ctx.fillStyle = particle.color;
        if (particle.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, particle.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-particle.size / 2, -particle.size * 0.32, particle.size, particle.size * 0.64);
        }
        ctx.restore();
      }

      if (elapsed < duration) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    window.addEventListener('resize', resize);
    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, duration, reducedMotion]);

  if (!active || reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
