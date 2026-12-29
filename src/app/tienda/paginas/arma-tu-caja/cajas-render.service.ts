import { Injectable, signal } from '@angular/core';
import { TamanoCaja } from '../../nucleo/modelos';
import { bajar, fotoCaja } from './adelanto';
import { EspacioPlano, PlanoCaja } from './plano';
import ESPACIOS_6 from '../../../../../public/escenas/caja-arriba-6/espacios.json';
import ESPACIOS_12 from '../../../../../public/escenas/caja-arriba-12/espacios.json';

/** Dónde queda la caja dentro de cada render (sin la sombra) y dónde cae el sello, en % de la imagen. */
const MEDIDAS: Record<TamanoCaja, { caja: EspacioPlano; sello: EspacioPlano }> = {
  12: { caja: { x: 8.05, y: 10.59, ancho: 83.9, alto: 80.94 }, sello: { x: 41, y: 28.8, ancho: 17.8, alto: 21.9 } },
  6: { caja: { x: 10.08, y: 9.1, ancho: 79.85, alto: 83.95 }, sello: { x: 33.6, y: 28.4, ancho: 32.7, alto: 22 } },
};

const POSICIONES: Record<TamanoCaja, unknown> = { 6: ESPACIOS_6, 12: ESPACIOS_12 };
const base = (t: TamanoCaja) => `escenas/caja-arriba-${t}/`;

/** Lo que solo se necesita al cerrar: la tapa sin estrella y la caja entera. */
export interface Tapa { cerrada: string; lisa: string; entera: string }

/**
 * Los renders de la caja vista desde arriba (`public/escenas/caja-arriba-N/`), pedidos por orden de necesidad:
 * las medidas vienen con el código (la caja dibujada ocupa el mismo sitio desde el primer instante), la foto abierta va primero
 * y lo del cierre recién cuando la caja está por llenarse. Si algo falla, se queda el dibujo.
 */
@Injectable({ providedIn: 'root' })
export class CajasRenderService {
  private readonly planos = { 6: leerRender(POSICIONES[6], 6, base(6)), 12: leerRender(POSICIONES[12], 12, base(12)) };
  private readonly fotos = signal<Partial<Record<TamanoCaja, string>>>({});
  private readonly tapas = signal<Partial<Record<TamanoCaja, Tapa>>>({});
  private pedidos = new Set<string>();

  plano(t: TamanoCaja): PlanoCaja | null { return this.planos[t]; }
  /** La foto de la caja abierta, ya bajada y lista para mostrarse de golpe; '' mientras tanto. */
  foto(t: TamanoCaja): string { return this.fotos()[t] ?? ''; }
  tapa(t: TamanoCaja): Tapa | null { return this.tapas()[t] ?? null; }

  pedir(t: TamanoCaja): void {
    const p = this.planos[t];
    if (p && this.primera(`foto${t}`)) void fotoCaja(t).then(abrir).then((m) => this.fotos.update((x) => ({ ...x, [t]: m.src }))).catch(() => undefined);
  }
  pedirCierre(t: TamanoCaja): void {
    const p = this.planos[t];
    if (!p || !this.primera(`cierre${t}`)) return;
    // Sin la toma final, la caja se queda sellada vista desde arriba.
    void Promise.all([bajar(p.cerrada).then(abrir), bajar(p.entera!).then(abrir).then((m) => m.src, () => '')])
      .then(([tapa, entera]) => this.tapas.update((x) => ({ ...x, [t]: { cerrada: tapa.src, lisa: tapaLisa(tapa, p.sello!), entera } }))).catch(() => undefined);
  }
  private primera(llave: string): boolean {
    if (this.pedidos.has(llave) || typeof Image !== 'function' || typeof Image.prototype.decode !== 'function') return false;
    this.pedidos.add(llave);
    return true;
  }
}

async function abrir(src: string): Promise<HTMLImageElement> {
  const m = new Image();
  m.src = src;
  await m.decode();
  return m;
}

/** Copia la zona del sello y borra la estrella: cada fila se rellena entre el color de su izquierda y el de su derecha. */
function tapaLisa(tapa: HTMLImageElement, zona: EspacioPlano): string {
  const x = Math.round((zona.x / 100) * tapa.naturalWidth), y = Math.round((zona.y / 100) * tapa.naturalHeight);
  const an = Math.round((zona.ancho / 100) * tapa.naturalWidth), al = Math.round((zona.alto / 100) * tapa.naturalHeight);
  const lienzo = Object.assign(document.createElement('canvas'), { width: an, height: al }), ctx = lienzo.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';
  ctx.drawImage(tapa, x, y, an, al, 0, 0, an, al);
  const d = ctx.getImageData(0, 0, an, al), px = d.data, borde = 5;
  for (let f = 0; f < al; f++) {
    const lado = (desde: number, c: number) => { let s = 0; for (let i = 0; i < borde; i++) s += px[(f * an + desde + i) * 4 + c]; return s / borde; };
    const a = [0, 1, 2].map((c) => lado(0, c)), b = [0, 1, 2].map((c) => lado(an - borde, c));
    for (let i = 0; i < an; i++) for (let c = 0; c < 3; c++) px[(f * an + i) * 4 + c] = a[c] + ((b[c] - a[c]) * i) / an + ((i * 7 + f * 13) % 3) / 3;
  }
  ctx.putImageData(d, 0, 0);
  return lienzo.toDataURL('image/webp', 0.95);
}

/** Valida lo que dice `espacios.json`; null si no sirve. */
export function leerRender(j: unknown, t: TamanoCaja, base: string): PlanoCaja | null {
  const d = j as { ancho?: number; alto?: number; espacios?: EspacioPlano[]; abierta?: string; cerrada?: string } | null;
  if (!d?.ancho || !d.alto || !d.abierta || !d.cerrada || d.espacios?.length !== t) return null;
  if (!d.espacios.every((e) => [e.x, e.y, e.ancho, e.alto].every(Number.isFinite))) return null;
  const { caja, sello } = MEDIDAS[t];
  return { proporcion: (caja.ancho * d.ancho) / (caja.alto * d.alto), caja, sello, espacios: d.espacios, abierta: base + d.abierta, cerrada: base + d.cerrada, entera: `escenas/${t === 12 ? 'caja' : 'caja6'}/cerrada.webp` };
}
