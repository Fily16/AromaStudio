/**
 * Descarga imágenes en PARALELO (vía proxy wsrv como JPG cuadrado) para incrustarlas
 * en Excel/PDF. Best-effort: las que fallan se omiten. Devuelve un mapa url -> ArrayBuffer.
 */
export async function fetchImages(
  urls: (string | null | undefined)[],
  onProgress?: (done: number, total: number) => void,
  size = 220,
  concurrency = 8
): Promise<Map<string, ArrayBuffer>> {
  const uniq = [...new Set(urls.filter((u): u is string => !!u && /^https?:\/\//i.test(u)))];
  const map = new Map<string, ArrayBuffer>();
  const total = uniq.length;
  let done = 0;
  let idx = 0;

  async function worker() {
    while (idx < uniq.length) {
      const u = uniq[idx++];
      try {
        if (new URL(u).origin === location.origin) {
          const propia = await propiaAJpg(u, size);
          if (propia) map.set(u, propia);
          continue;
        }
        const proxied = `https://images.weserv.nl/?url=${encodeURIComponent(u)}&w=${size}&h=${size}&fit=cover&output=jpg`;
        const res = await fetch(proxied);
        if (res.ok) map.set(u, await res.arrayBuffer());
      } catch { /* omite */ } finally {
        done++;
        onProgress?.(done, total);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, uniq.length) }, () => worker()));
  return map;
}

/** Foto de la propia tienda (los recortes): entera, centrada sobre blanco y en JPG, sin pasar por el servicio externo. */
async function propiaAJpg(url: string, size: number): Promise<ArrayBuffer | null> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = size;
  const c = lienzo.getContext('2d');
  if (!c) return null;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, size, size);
  const e = (size * 0.94) / Math.max(img.naturalWidth, img.naturalHeight);
  const w = img.naturalWidth * e, h = img.naturalHeight * e;
  c.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.9));
  return blob ? blob.arrayBuffer() : null;
}

/** ArrayBuffer -> data URL base64 (para jsPDF.addImage). */
export function bufferToDataUrl(ab: ArrayBuffer): string {
  const bytes = new Uint8Array(ab);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  return 'data:image/jpeg;base64,' + btoa(binary);
}
