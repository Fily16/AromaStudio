import { Injectable, computed, inject, signal } from '@angular/core';
import { CajaService } from './caja.service';
import { ContenidoService } from './contenido.service';
import { CajaVista, ProductoBelleza, TamanoCaja } from './modelos';
import { leerPrecio } from './texto';

export interface LineaGanancia {
  producto: ProductoBelleza;
  cantidad: number;
  costoUnidad: number;
  inversion: number;
  /** Lo escribe la persona. null = todavía no lo puso. */
  precioVenta: number | null;
  ingreso: number | null;
  ganancia: number | null;
  gananciaUnidad: number | null;
}
export interface ResumenGanancia {
  lineas: LineaGanancia[];
  unidades: number;
  inversion: number;
  /** null mientras falte algún precio de venta: nunca se muestra una ganancia a medias. */
  ingreso: number | null;
  ganancia: number | null;
  /** Ganancia sobre lo invertido, en %. */
  porcentaje: number | null;
  faltanPrecios: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function calcularGanancia(
  items: { producto: ProductoBelleza; cantidad: number; precioVenta: number | null }[], tamano: TamanoCaja,
): ResumenGanancia {
  const lineas = items.filter((i) => i.cantidad > 0).map((i): LineaGanancia => {
    const costoUnidad = tamano === 12 ? i.producto.precios.caja12 : i.producto.precios.caja6;
    const inversion = costoUnidad * i.cantidad;
    const pv = i.precioVenta;
    return {
      ...i, costoUnidad, inversion,
      ingreso: pv == null ? null : r2(pv * i.cantidad),
      ganancia: pv == null ? null : r2(pv * i.cantidad - inversion),
      gananciaUnidad: pv == null ? null : r2(pv - costoUnidad),
    };
  });
  const inversion = lineas.reduce((s, l) => s + l.inversion, 0);
  const faltanPrecios = lineas.filter((l) => l.precioVenta == null).length;
  const listo = lineas.length > 0 && faltanPrecios === 0;
  const ingreso = listo ? r2(lineas.reduce((s, l) => s + l.ingreso!, 0)) : null;
  const ganancia = ingreso == null ? null : r2(ingreso - inversion);
  return {
    lineas, unidades: lineas.reduce((s, l) => s + l.cantidad, 0), inversion, ingreso, ganancia,
    porcentaje: ganancia == null || !inversion ? null : Math.round((ganancia / inversion) * 100), faltanPrecios,
  };
}

/**
 * Simulador para negocio. El precio de venta SIEMPRE lo escribe la persona; aquí no se sugiere ninguno.
 * Dos modos: un producto (elige producto, tamaño y precio) o la caja que ya armó.
 */
@Injectable({ providedIn: 'root' })
export class GananciaService {
  private contenido = inject(ContenidoService);
  private caja = inject(CajaService);

  /** 'producto' = una caja completa del mismo producto · 'caja' = la caja activa del cliente. */
  readonly modo = signal<'producto' | 'caja'>('producto');
  readonly slug = signal('');
  readonly tamanoElegido = signal<TamanoCaja>(6);
  /** Precio de venta por slug, tal como lo entendimos. */
  readonly precios = signal<Record<string, number | null>>({});

  readonly producto = computed(() => this.contenido.producto(this.slug()) ?? this.contenido.belleza()[0] ?? null);
  readonly tamano = computed<TamanoCaja>(() => (this.modo() === 'caja' ? this.caja.tamano() : this.tamanoElegido()));
  private readonly items = computed(() => {
    const precio = (s: string) => this.precios()[s] ?? null;
    if (this.modo() === 'caja') {
      return this.caja.activa().lineas.map((l) => ({ producto: l.producto, cantidad: l.cantidad, precioVenta: precio(l.producto.slug) }));
    }
    const p = this.producto();
    return p ? [{ producto: p, cantidad: this.tamanoElegido() as number, precioVenta: precio(p.slug) }] : [];
  });
  /** Con la caja del cliente se invierte lo que se paga hoy: el precio de 12 recién cuenta con las 12 puestas. */
  private readonly tarifa = computed<TamanoCaja>(() => (this.modo() === 'caja' ? this.caja.activa().tarifa : this.tamanoElegido()));
  readonly resumen = computed(() => calcularGanancia(this.items(), this.tarifa()));
  /** Mismos precios de venta en caja de 6 y en caja de 12 (ganancia por unidad), para comparar. */
  readonly comparacion = computed(() => {
    const por = (t: TamanoCaja) => {
      const r = calcularGanancia(this.items(), t);
      return r.ganancia == null || !r.unidades ? null : r2(r.ganancia / r.unidades);
    };
    return { caja6: por(6), caja12: por(12) };
  });

  /** Recibe lo que se escribió en el campo ('75', '75,50'). Texto inválido o vacío = sin precio. */
  escribirPrecio(slug: string, texto: string | number): void {
    this.precios.update((p) => ({ ...p, [slug]: leerPrecio(texto) }));
  }
  elegirProducto(slug: string): void { this.slug.set(slug); this.modo.set('producto'); }
  usarMiCaja(): CajaVista { this.modo.set('caja'); return this.caja.activa(); }
  limpiar(): void { this.precios.set({}); }
}
