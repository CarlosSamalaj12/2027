import { useEffect, useState } from 'react';

/**
 * Crea una URL temporal para previsualizar el archivo elegido antes de subirlo.
 */
export function useFilePreview(file) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    if (!file) {
      setUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return url;
}
