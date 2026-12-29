import type { TamanoCaja } from '../../nucleo/modelos';

/*
 * Entrada rápida a Arma tu caja. Este archivo va en el paquete inicial (lo importa `app.routes.ts`): no debe importar código.
 * Si la persona llega directo a la página, el código y la foto de la caja se piden ya, sin esperar a que arranque la tienda.
 */
const bajadas = new Map<string, Promise<string>>();

/** Baja una imagen una sola vez y da una dirección local: mostrarla después no vuelve a pedirla a la red. */
export function bajar(src: string, priority: 'high' | 'auto' = 'auto'): Promise<string> {
  let p = bajadas.get(src);
  if (!p) {
    p = fetch(src, { priority } as RequestInit)
      .then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.blob(); })
      .then((b) => { if (!b.type.startsWith('image/')) throw new Error('no es una imagen'); return URL.createObjectURL(b); });
    p.catch(() => bajadas.delete(src));
    bajadas.set(src, p);
  }
  return p;
}
export const fotoCaja = (t: TamanoCaja) => bajar(`escenas/caja-arriba-${t}/abierta.webp`, 'high');

function tamanoGuardado(): TamanoCaja {
  try {
    const g = JSON.parse(localStorage.getItem('nurevia_cajas_v1') ?? '{}') as { cajas?: { id: string; tamano: number }[]; activa?: string };
    return g.cajas?.find((c) => c.id === g.activa)?.tamano === 12 ? 12 : 6;
  } catch { return 6; }
}

export function cargarArmaTuCaja() {
  void fotoCaja(tamanoGuardado()).catch(() => undefined);
  return import('./arma-tu-caja.component').then((m) => m.ArmaTuCajaComponent);
}
if (typeof location !== 'undefined' && /\/arma-tu-caja\/?$/.test(location.pathname)) void cargarArmaTuCaja().catch(() => undefined);
