import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { CartService } from '../../services/cart.service';
import { removedItemsNotice } from '../../shared/unavailable-items.util';
import { alCambiarEnOtraPestana, guardar, leerGuardado } from './almacen';
import { CanalPerfume } from './modelos';
import { MINIMO_ENCARGO, nombreVisible, promoAgotada, puedeStock } from './perfumes';
import { PerfumesService } from './perfumes.service';
import { plural } from './texto';

export const CLAVE_PEDIDO = 'nurevia_perfumes_v1';
/** [id, cantidad]. Nunca se guardan precios, nombres ni datos del cliente. */
type Linea = [number, number];
interface Memoria { canal: CanalPerfume; perfumes: Linea[]; packs: Linea[] }

const lineas = (x: unknown): Linea[] => {
  const m = new Map<number, number>();
  for (const l of Array.isArray(x) ? x : []) {
    if (Array.isArray(l) && l.length === 2 && l.every((n) => Number.isInteger(n) && n > 0) && l[1] <= 999) m.set(l[0], l[1]);
  }
  return [...m];
};
function leer(): Memoria | null {
  const o = leerGuardado(CLAVE_PEDIDO) as Partial<Memoria> | null;
  if (!o || (o.canal !== 'STOCK' && o.canal !== 'CONSOLIDADO')) return null;
  const m: Memoria = { canal: o.canal, perfumes: lineas(o.perfumes), packs: o.canal === 'STOCK' ? lineas(o.packs) : [] };
  return m.perfumes.length || m.packs.length ? m : null;
}

/**
 * El pedido de perfumes y packs sobrevive a una recarga. Guarda solo ids, cantidades y canal; al volver lo arma otra
 * vez en `CartService` con los precios, el stock y el estado que el backend da en ese momento.
 * Mientras el backend no responda, lo guardado no se toca.
 */
@Injectable({ providedIn: 'root' })
export class MemoriaPedidoService {
  private cart = inject(CartService);
  private datos = inject(PerfumesService);

  /** Lo guardado que todavía no volvió al carrito. */
  private readonly pendiente = signal<Memoria | null>(leer());
  readonly unidades = computed(() => {
    const p = this.pendiente();
    return p ? [...p.perfumes, ...p.packs].reduce((s, [, n]) => s + n, 0) : 0;
  });
  /** El backend falló y quedan cosas por recuperar: ofrecer `reintentar()`. */
  readonly fallo = computed(() => {
    const p = this.pendiente();
    if (!p) return false;
    return (p.perfumes.length > 0 && (this.datos.estado() === 'error' || (p.canal === 'STOCK' && this.datos.estadoStock() === 'error')))
      || (p.packs.length > 0 && this.datos.estadoPromociones() === 'error');
  });
  /** Qué cambió al recuperarlo. `PedidoStore` lo pasa a su aviso de «no disponibles» y lo limpia. */
  readonly aviso = signal('');

  constructor() {
    if (this.pendiente()) queueMicrotask(() => this.datos.cargar());
    alCambiarEnOtraPestana(CLAVE_PEDIDO, () => {
      const nuevo = leer();
      if (JSON.stringify(nuevo) === JSON.stringify(this.foto())) return;
      this.cart.clear();
      this.pendiente.set(nuevo);
      this.datos.cargar();
    });
    effect(() => {
      const p = this.pendiente();
      if (!p) return;
      // Una lista vacía no prueba que todo se retiró: se espera a una respuesta con perfumes.
      const perfumes = p.perfumes.length > 0 && this.datos.estado() === 'listo' && this.datos.perfumes().length > 0
        && (p.canal !== 'STOCK' || this.datos.estadoStock() === 'listo');
      const packs = p.packs.length > 0 && this.datos.estadoPromociones() === 'listo';
      if (perfumes || packs) untracked(() => this.recuperar(p, perfumes, packs));
    });
    effect(() => {
      const f = this.foto();
      if (f || leerGuardado(CLAVE_PEDIDO)) guardar(CLAVE_PEDIDO, f);
    });
  }

  reintentar(): void { this.datos.reintentar(); }

  /** Lo que debe quedar guardado: el carrito de ahora más lo que falta recuperar. */
  private foto(): Memoria | null {
    const p = this.pendiente();
    const canal = this.cart.catalogType() ?? p?.canal;
    if (!canal) return null;
    const unir = (a: Linea[] = [], b: Linea[]): Linea[] => {
      const m = new Map(a);
      b.forEach(([id, n]) => m.set(id, (m.get(id) ?? 0) + n));
      return [...m];
    };
    const mismo = p?.canal === canal ? p : null;
    const f: Memoria = {
      canal,
      perfumes: unir(mismo?.perfumes, this.cart.cartItems().map((i): Linea => [i.product.id, i.quantity])),
      packs: unir(mismo?.packs, this.cart.promoItems().map((i): Linea => [i.promo.id, i.quantity])),
    };
    return f.perfumes.length || f.packs.length ? f : null;
  }

  private recuperar(p: Memoria, conPerfumes: boolean, conPacks: boolean): void {
    let perdidos = 0;
    let retirados = 0;
    const cambios: string[] = [];
    const ajustes: string[] = [];
    const ajuste = (nombre: string, hay: number) => ajustes.push(`De ${nombre} ${hay === 1 ? 'queda 1 unidad' : `quedan ${hay} unidades`}: ajustamos tu cantidad.`);

    for (const [id, n] of conPerfumes ? p.perfumes : []) {
      const x = this.datos.perfumes().find((o) => o.id === id);
      if (!x) { perdidos++; continue; }
      const stock = this.datos.stockDe(id);
      if (p.canal === 'STOCK' && !puedeStock(x, stock)) {
        retirados++;
        cambios.push(`${nombreVisible(x.name)} ya no tiene entrega inmediata${this.datos.encargoAbierto() ? '; ahora va por encargo, en un pedido aparte' : ''}.`);
        continue;
      }
      const ya = this.cart.cartItems().find((i) => i.product.id === id)?.quantity ?? 0;
      const caben = p.canal === 'STOCK' ? Math.min(n, stock - ya) : n;
      if (caben < n) ajuste(nombreVisible(x.name), stock);
      if (caben > 0 && !this.cart.addItem(x, caben, p.canal, p.canal === 'STOCK' ? x.stockPricePen! : x.wholesalePricePen!)) {
        retirados++;
        cambios.push(`${nombreVisible(x.name)} no va en el mismo pedido que lo que acabas de agregar.`);
      }
    }
    for (const [id, n] of conPacks ? p.packs : []) {
      const x = this.datos.promociones().find((o) => o.id === id);
      if (!x || promoAgotada(x)) { perdidos++; continue; }
      const ya = this.cart.promoItems().find((i) => i.promo.id === id)?.quantity ?? 0;
      if (ya + n > x.stockQty) ajuste(nombreVisible(x.name), x.stockQty);
      if (ya < x.stockQty && !this.cart.addPromo(x, n)) {
        retirados++;
        cambios.push(`${nombreVisible(x.name)} no va en el mismo pedido que lo que acabas de agregar.`);
      }
    }

    const queda: Memoria = { canal: p.canal, perfumes: conPerfumes ? [] : p.perfumes, packs: conPacks ? [] : p.packs };
    this.pendiente.set(queda.perfumes.length || queda.packs.length ? queda : null);
    if (perdidos) cambios.unshift(`${plural(perdidos, 'producto de tu pedido ya no está disponible', 'productos de tu pedido ya no están disponibles')}.`);
    if (cambios.length || ajustes.length) this.aviso.set([this.aviso(), ...ajustes, this.redactar(cambios.join(' '), perdidos + retirados)].filter(Boolean).join(' '));
  }

  /** Mismo cierre que cuando el backend rechaza un perfume: qué se quitó y qué falta hacer. */
  private redactar(mensaje: string, quitados: number): string {
    if (!quitados) return mensaje;
    const unidades = this.cart.cartItems().reduce((s, i) => s + i.quantity, 0);
    if (this.cart.isEmpty() && !this.unidades()) return removedItemsNotice(mensaje, quitados, 'empty');
    if (this.cart.catalogType() === 'CONSOLIDADO' && unidades < MINIMO_ENCARGO) return removedItemsNotice(mensaje, quitados, 'add');
    return `${mensaje} ${quitados > 1 ? 'Ya los quitamos' : 'Ya lo quitamos'} de tu pedido.`;
  }
}
