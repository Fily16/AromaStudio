import { CajaVista, ProductoBelleza, TamanoCaja } from '../../nucleo/modelos';
import { plural, soles } from '../../nucleo/texto';
import { PAPEL, TINTA, tintaSobre } from '../../ui/tono';

/** Imagen vertical de la caja para historias: 1080x1920, dibujada en el propio teléfono. */
export const ANCHO = 1080, ALTO = 1920;
/** Instagram tapa ~250 px arriba y ~300 abajo con sus botones: ahí no va nada que haya que leer. */
const CABEZA = 250, PIE = 1370;
const LINEA = 6, AIRE = 22;

export interface Celda { x: number; y: number; ancho: number; alto: number }

/** La planta de la caja: 3x2 en la de 6 (como la caja real) y 4x3 en la de 12, para que los envases salgan grandes. */
export function celdas(t: TamanoCaja): Celda[] {
  const columnas = t === 12 ? 4 : 3, filas = t / columnas;
  const ancho = (ANCHO - LINEA * (columnas - 1)) / columnas, alto = (PIE - CABEZA - LINEA * (filas + 1)) / filas;
  return Array.from({ length: t }, (_, i) => ({
    x: (i % columnas) * (ancho + LINEA), y: CABEZA + LINEA + Math.floor(i / columnas) * (alto + LINEA), ancho, alto,
  }));
}

/** Parte un nombre en renglones que caben; si sobra, el último termina en puntos suspensivos. */
export function renglones(texto: string, cabe: (t: string) => boolean, max: number): string[] {
  const out: string[] = [];
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const junto = out.length ? `${out[out.length - 1]} ${palabra}` : palabra;
    if (out.length && cabe(junto)) out[out.length - 1] = junto; else out.push(palabra);
  }
  if (out.length <= max) return out;
  const r = out.slice(0, max);
  while (r[max - 1].includes(' ') && !cabe(`${r[max - 1]}…`)) r[max - 1] = r[max - 1].replace(/\s+\S+$/, '');
  r[max - 1] += '…';
  return r;
}

const cargar = (src: string) => new Promise<HTMLImageElement | null>((listo) => {
  const m = new Image();
  m.onload = () => listo(m); m.onerror = () => listo(null);
  m.src = new URL(src, document.baseURI).href;
});

const letra = (peso: number, px: number, estrecha = true) => `${peso} ${estrecha ? 'semi-condensed ' : ''}${px}px "Archivo Nurevia", Arial, sans-serif`;

/** Dibuja la imagen. null si el navegador no puede (sin lienzo) o la caja está vacía. */
export async function dibujarLamina(caja: CajaVista, enlace: string, titulo: string): Promise<Blob | null> {
  const lienzo = Object.assign(document.createElement('canvas'), { width: ANCHO, height: ALTO });
  const ctx = lienzo.getContext('2d');
  if (!ctx || caja.vacia) return null;
  const unicos = new Map<string, Promise<HTMLImageElement | null>>();
  for (const p of caja.espacios) if (p && !unicos.has(p.slug)) unicos.set(p.slug, cargar(p.recorte.src));
  const [logo, toma] = await Promise.all([
    cargar('marca/nurevia-claro.svg'), cargar(`escenas/${caja.tamano === 12 ? 'caja' : 'caja6'}/cerrada.webp`),
    document.fonts?.load(letra(680, 40)), document.fonts?.load(letra(450, 30)),
  ]);
  const fotos = new Map<string, HTMLImageElement | null>();
  for (const [slug, f] of unicos) fotos.set(slug, await f);

  ctx.fillStyle = TINTA; ctx.fillRect(0, 0, ANCHO, PIE);
  if (logo) ctx.drawImage(logo, 56, 146, 250, 250 * (413 / 1522));
  celdas(caja.tamano).forEach((c, i) => {
    const p = caja.espacios[i];
    ctx.fillStyle = p?.tono ?? '#ffffff'; ctx.fillRect(c.x, c.y, c.ancho, c.alto);
    if (p) celda(ctx, c, p, fotos.get(p.slug) ?? null, caja.tamano);
  });

  // Abajo, el cartel: qué es, cuánto cuesta y dónde se arma. A la derecha, la caja ya cerrada.
  ctx.fillStyle = PAPEL; ctx.fillRect(0, PIE, ANCHO, ALTO - PIE);
  if (toma) { const w = caja.tamano === 12 ? 880 : 1000, h = w * 0.625; ctx.drawImage(toma, caja.tamano === 12 ? 470 : 480, PIE + 10, w, h); }
  ctx.fillStyle = TINTA; ctx.textBaseline = 'alphabetic';
  espaciar(ctx, -2); ctx.font = letra(680, 62); ctx.fillText(titulo, 54, PIE + 88);
  espaciar(ctx, -7); ctx.font = letra(680, 158); ctx.fillText(soles(caja.total), 48, PIE + 232);
  espaciar(ctx, 0); ctx.font = letra(520, 34, false);
  ctx.fillText(`${plural(caja.llenos, 'producto', 'productos')} en total`, 56, PIE + 286);
  ctx.font = letra(620, 34); ctx.fillText(enlace, 56, PIE + 372);
  ctx.fillRect(56, PIE + 384, ctx.measureText(enlace).width, 3);
  return new Promise((r) => lienzo.toBlob(r, 'image/jpeg', 0.93));
}

function celda(ctx: CanvasRenderingContext2D, c: Celda, p: ProductoBelleza, foto: HTMLImageElement | null, t: TamanoCaja) {
  const px = t === 12 ? 25 : 32, max = t === 12 ? 2 : 3, ancho = c.ancho - AIRE * 2;
  ctx.fillStyle = tintaSobre(p.tono); ctx.textBaseline = 'alphabetic'; espaciar(ctx, 0);
  ctx.font = letra(450, px - 3, false); ctx.fillText(p.marca, c.x + AIRE, c.y + AIRE + px * 0.8);
  ctx.font = letra(660, px);
  const lineas = renglones(p.nombreCorto, (x) => ctx.measureText(x).width <= ancho, max);
  lineas.forEach((l, i) => ctx.fillText(l, c.x + AIRE, c.y + AIRE + px * (1.95 + i * 1.08)));
  if (!foto) return;
  const arriba = AIRE + px * (1.95 + (max - 1) * 1.08) + 24, alto = c.alto - arriba;
  const e = Math.min((c.ancho * 0.84) / foto.naturalWidth, alto / foto.naturalHeight);
  // Se apoya en la base de su espacio, como en la repisa de la tienda.
  ctx.drawImage(foto, c.x + (c.ancho - foto.naturalWidth * e) / 2, c.y + c.alto - foto.naturalHeight * e, foto.naturalWidth * e, foto.naturalHeight * e);
}

function espaciar(ctx: CanvasRenderingContext2D, px: number) { if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`; }

/** Abre el menú de compartir del teléfono; si no existe, descarga la imagen. */
export async function compartirLamina(imagen: Blob, texto: string, url: string): Promise<'compartida' | 'descargada' | 'cancelada'> {
  const archivo = new File([imagen], 'mi-caja-nurevia.jpg', { type: 'image/jpeg' });
  const datos = { files: [archivo], text: `${texto} ${url}` };
  // En computadora el menú del sistema estorba más de lo que ayuda: ahí se descarga.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(datos)) {
    try { await navigator.share(datos); return 'compartida'; } catch (e) { if ((e as Error)?.name === 'AbortError') return 'cancelada'; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(imagen), download: archivo.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  return 'descargada';
}
