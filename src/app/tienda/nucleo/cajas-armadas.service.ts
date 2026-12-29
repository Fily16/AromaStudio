import { Injectable, computed, inject } from '@angular/core';
import { CajaService, verCaja } from './caja.service';
import { CatalogoService } from './catalogo.service';
import { ContenidoService } from './contenido.service';
import { CajaArmadaEditable, CajaVista, ProductoBelleza, Resultado } from './modelos';

export interface CajaArmada {
  slug: string;
  nombre: string;
  texto: string;
  productos: ProductoBelleza[];
  /** La caja de 6 ya calculada (misma regla de precio que el resto): `espacios`, `lineas`, `total`, `precioPromedio`. */
  caja: CajaVista;
}

const UNIDADES = 6;

/**
 * Elige los 6 productos de una mezcla con un criterio que se comprueba en las fichas. [] si no alcanza para 6.
 * Con `productos` elegidos a mano, manda esa lista (se puede repetir un producto).
 */
export function elegirMezcla(m: CajaArmadaEditable, disponibles: ProductoBelleza[]): ProductoBelleza[] {
  if (m.productos.length) {
    const mano = m.productos.map((s) => disponibles.find((p) => p.slug === s)).filter((p): p is ProductoBelleza => !!p);
    return mano.length === UNIDADES ? mano : [];
  }
  let quedan = disponibles.filter((p) =>
    (!m.categoria || p.categoria === m.categoria) && (!m.ingrediente || p.ingredientesSlugs.includes(m.ingrediente)));
  if (m.regla === 'menor-precio') quedan = [...quedan].sort((a, b) => a.precios.caja6 - b.precios.caja6 || a.orden - b.orden);
  const out: ProductoBelleza[] = [];
  const pasos = ['limpiar', 'tratar', 'hidratar', 'proteger'];
  const puestos = (paso: string) => out.filter((p) => p.paso === paso).length;
  while (out.length < UNIDADES && quedan.length) {
    // Por pasos o marcas: siempre del paso que menos tiene, para que la caja quede variada.
    const p = m.regla === 'pasos' || m.regla === 'marcas-distintas'
      ? quedan.reduce((a, b) => (puestos(b.paso) - puestos(a.paso) || (m.regla === 'pasos' ? pasos.indexOf(b.paso) - pasos.indexOf(a.paso) : 0)) < 0 ? b : a)
      : quedan[0];
    out.push(p);
    quedan = quedan.filter((x) => x !== p && (m.regla !== 'marcas-distintas' || x.marca !== p.marca));
  }
  const completa = out.length === UNIDADES && (m.regla !== 'pasos' || pasos.every((s) => puestos(s) > 0));
  return completa ? out : [];
}

/** Cajas ya armadas de 6. Nombre, texto y criterio se editan en `tienda.json → cajasArmadas`. */
@Injectable({ providedIn: 'root' })
export class CajasArmadasService {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  private caja = inject(CajaService);

  /** Solo las que hoy se pueden completar con lo que está a la venta. */
  readonly cajas = computed<CajaArmada[]>(() => {
    const disponibles = this.catalogo.paraCaja().map((v) => v.belleza!);
    const porSlug = new Map(disponibles.map((p) => [p.slug, p]));
    return this.contenido.tienda().cajasArmadas.filter((m) => m.visible).flatMap((m) => {
      const productos = elegirMezcla(m, disponibles);
      if (!productos.length) return [];
      const caja = verCaja({ id: `armada-${m.slug}`, tamano: UNIDADES, espacios: productos.map((p) => p.slug) }, (s) => porSlug.get(s) ?? null, m.nombre);
      return [{ slug: m.slug, nombre: m.nombre, texto: m.texto, productos, caja }];
    });
  });

  porSlug(slug: string): CajaArmada | null { return this.cajas().find((c) => c.slug === slug) ?? null; }

  /** La caja del cliente que ya tiene exactamente esta mezcla, o null: para mostrar «Ya está en tu pedido». */
  puesta(slug: string): CajaVista | null {
    const firma = (p: (ProductoBelleza | null)[]) => p.map((x) => x?.slug ?? '').sort().join();
    const m = this.porSlug(slug);
    return m ? this.caja.cajas().find((c) => c.tamano === UNIDADES && firma(c.espacios) === firma(m.productos)) ?? null : null;
  }

  /**
   * Pone la mezcla en una caja de 6 NUEVA (o en una que esté vacía) y la deja activa.
   * Nunca toca lo que la persona ya tenía. Falla solo si llegó al tope de cajas.
   */
  poner(slug: string): Resultado {
    const m = this.porSlug(slug);
    if (!m) return { ok: false, motivo: 'no-disponible', mensaje: 'Esta caja no está disponible en este momento.' };
    const abierta = this.caja.nuevaCaja(UNIDADES);
    if (!abierta.ok) return abierta;
    const r = this.caja.agregarVarios(m.productos.map((p) => p.slug));
    return r.ok ? { ok: true, mensaje: `«${m.nombre}» está en tu pedido. Puedes cambiar lo que quieras.` } : r;
  }
}
