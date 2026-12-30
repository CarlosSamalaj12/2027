import { useLayoutEffect, useState } from 'react';

/**
 * Mide un elemento con ResizeObserver. Se usa para calcular el tablero que cabe
 * exactamente en el espacio disponible (vertical u horizontal) sin scroll de página.
 */
export function useElementSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    const measure = () => {
      const rect = element.getBoundingClientRect();
      setSize((previous) => {
        const next = { width: rect.width, height: rect.height };
        if (
          Math.abs(previous.width - next.width) < 0.5 &&
          Math.abs(previous.height - next.height) < 0.5
        ) {
          return previous;
        }
        return next;
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('orientationchange', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('orientationchange', measure);
    };
  }, [ref]);

  return size;
}
