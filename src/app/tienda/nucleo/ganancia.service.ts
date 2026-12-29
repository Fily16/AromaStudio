import { Injectable, computed, inject, signal } from '@angular/core';
import { ContenidoService } from './contenido.service';
import { ProductoBelleza, Tramo } from './modelos';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { precioEn, tramoDe } from './cuenta-bolsa';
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

/** `tramo`: precio con el que se compra (1, 6 o 12). Sin él sale del total de unidades, igual que en la bolsa. */
export function calcularGanancia(
  items: { producto: ProductoBelleza; cantidad: number; precioVenta: number | null }[],
  tramo: Tramo = tramoDe(items.reduce((s, i) => s + Math.max(0, i.cantidad), 0)),
): ResumenGanancia {
  const lineas = items.filter((i) => i.cantidad > 0).map((i): LineaGanancia => {
    const costoUnidad = precioEn(i.producto, tramo);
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
 * `deBolsa()` hace la cuenta de lo que ya está en la bolsa; para otra lista de cantidades, `calcularGanancia()`.
 */
@Injectable({ providedIn: 'root' })
export class GananciaService {
  private contenido = inject(ContenidoService);
  private bolsa = inject(BolsaBellezaService);

  /** Producto elegido para la cuenta rápida. */
  readonly slug = signal('');
  /** Precio de venta por slug, tal como lo entendimos. */
  readonly precios = signal<Record<string, number | null>>({});

  /** Ganancia de lo que hay en la bolsa, con el precio que rige hoy y los precios de venta que escribió la persona. */
  readonly deBolsa = computed(() => calcularGanancia(
    this.bolsa.renglones().map((r) => ({ producto: r.producto, cantidad: r.cantidad, precioVenta: this.precios()[r.producto.slug] ?? null })),
    this.bolsa.tramo()));

  readonly producto = computed(() => this.contenido.producto(this.slug()) ?? this.contenido.belleza()[0] ?? null);

  /** Recibe lo que se escribió en el campo ('75', '75,50'). Texto inválido o vacío = sin precio. */
  escribirPrecio(slug: string, texto: string | number): void {
    this.precios.update((p) => ({ ...p, [slug]: leerPrecio(texto) }));
  }
  elegirProducto(slug: string): void { this.slug.set(slug); }
  limpiar(): void { this.precios.set({}); }
}
