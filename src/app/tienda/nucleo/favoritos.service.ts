import { Injectable, computed, inject, signal } from '@angular/core';
import { CatalogoService } from './catalogo.service';
import { Resultado, VistaProducto } from './modelos';
import { alCambiarEnOtraPestana, guardar, leerGuardado } from './almacen';
import { soles } from './texto';

const claves = (v: unknown, max: number): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && /^(belleza|perfume):/.test(x)))].slice(0, max) : [];

/** Productos guardados en este navegador (no hay cuentas de usuario). */
@Injectable({ providedIn: 'root' })
export class FavoritosService {
  private static readonly CLAVE = 'nurevia_favoritos_v1';
  private catalogo = inject(CatalogoService);
  private readonly ids = signal<string[]>([]);

  /** Los que hoy existen, el último guardado primero. Los que no están no se borran (el backend puede estar caído). */
  readonly productos = computed(() => this.ids().map((k) => this.catalogo.porId(k)).filter((v) => v !== null));
  readonly total = computed(() => this.productos().length);
  /** Hay algo guardado que todavía no responde el servidor. */
  readonly pendientes = computed(() => this.ids().length > this.total());

  constructor() {
    const leer = () => this.ids.set(claves(leerGuardado(FavoritosService.CLAVE), 200));
    leer();
    alCambiarEnOtraPestana(FavoritosService.CLAVE, leer);
  }

  tiene(clave: string): boolean { return this.ids().includes(clave); }

  /** Devuelve true si quedó guardado. */
  alternar(clave: string): boolean {
    const estaba = this.tiene(clave);
    this.ids.set(estaba ? this.ids().filter((k) => k !== clave) : [clave, ...this.ids()]);
    guardar(FavoritosService.CLAVE, this.ids());
    return !estaba;
  }
  vaciar(): void { this.ids.set([]); guardar(FavoritosService.CLAVE, []); }
}

export interface FilaComparacion {
  etiqueta: string;
  /** Un valor por producto, en el mismo orden. '' = la ficha no lo dice (mostrar «—»). */
  valores: string[];
  distintos: boolean;
}

/** Hasta 3 productos del mismo tipo, lado a lado. */
@Injectable({ providedIn: 'root' })
export class ComparadorService {
  static readonly MAX = 3;
  private static readonly CLAVE = 'nurevia_comparar_v1';
  private catalogo = inject(CatalogoService);
  private readonly ids = signal<string[]>([]);

  readonly productos = computed(() => this.ids().map((k) => this.catalogo.porId(k)).filter((v) => v !== null));
  readonly total = computed(() => this.productos().length);
  /** Hay algo guardado que todavía no responde el servidor. */
  readonly pendientes = computed(() => this.ids().length > this.total());
  readonly lleno = computed(() => this.total() >= ComparadorService.MAX);
  readonly puedeComparar = computed(() => this.total() >= 2);
  readonly filas = computed(() => filasDe(this.productos(), this.catalogo));

  constructor() {
    const leer = () => this.ids.set(claves(leerGuardado(ComparadorService.CLAVE), ComparadorService.MAX));
    leer();
    alCambiarEnOtraPestana(ComparadorService.CLAVE, leer);
  }

  tiene(clave: string): boolean { return this.ids().includes(clave); }

  agregar(v: VistaProducto): Resultado {
    if (this.tiene(v.clave)) return { ok: false, motivo: 'repetido', mensaje: 'Ya está en tu comparación.' };
    const actuales = this.productos();
    if (actuales.length && actuales[0].tipo !== v.tipo) {
      return { ok: false, motivo: 'otro-tipo', mensaje: 'Compara productos del mismo tipo: belleza con belleza, perfumes con perfumes.' };
    }
    if (actuales.length >= ComparadorService.MAX) {
      return { ok: false, motivo: 'tope', mensaje: `Puedes comparar hasta ${ComparadorService.MAX}. Quita uno para agregar otro.` };
    }
    this.fijar([...actuales.map((x) => x.clave), v.clave]);
    return { ok: true, mensaje: 'Agregado a tu comparación.' };
  }
  quitar(clave: string): void { this.fijar(this.ids().filter((k) => k !== clave)); }
  alternar(v: VistaProducto): Resultado {
    if (!this.tiene(v.clave)) return this.agregar(v);
    this.quitar(v.clave);
    return { ok: true, mensaje: 'Quitado de tu comparación.' };
  }
  vaciar(): void { this.fijar([]); }

  private fijar(ids: string[]): void { this.ids.set(ids); guardar(ComparadorService.CLAVE, ids); }
}

function filasDe(ps: VistaProducto[], catalogo: CatalogoService): FilaComparacion[] {
  if (!ps.length) return [];
  const fila = (etiqueta: string, de: (v: VistaProducto) => string): FilaComparacion => {
    const valores = ps.map(de);
    return { etiqueta, valores, distintos: new Set(valores).size > 1 };
  };
  const linea = (i: number) => (v: VistaProducto) => (v.estado === 'caja' && v.precio.lineas[i] ? v.precio.lineas[i].texto : '');
  const canal = (c: string) => (v: VistaProducto) => {
    const o = v.canales.find((x) => x.canal === c);
    return o?.disponible ? soles(o.precio) : '';
  };
  const filas = ps[0].tipo === 'belleza'
    ? [
        fila('En caja de 6', linea(0)), fila('En caja de 12', linea(1)),
        fila('Tamaño', (v) => v.tamano),
        fila('Categoría', (v) => v.categoriaNombre),
        fila('Paso', (v) => catalogo.pasos().find((p) => p.slug === v.belleza?.paso)?.nombre ?? ''),
        fila('Textura', (v) => catalogo.textura(v.belleza?.textura ?? '')?.nombre ?? ''),
        fila('Tipo de piel', (v) => (v.belleza?.piel.includes('todo tipo') ? 'Todo tipo' : v.belleza?.piel.join(', ') ?? '')),
        fila('Qué lleva', (v) => v.belleza?.ingredientes.join(', ') ?? ''),
        fila('Modo de uso', (v) => v.belleza?.modoUso ?? ''),
      ]
    : [
        fila('Entrega inmediata', canal('STOCK')), fila('Por encargo', canal('CONSOLIDADO')),
        fila('Tamaño', (v) => v.tamano), fila('Marca', (v) => v.marca),
      ];
  return filas.filter((f) => f.valores.some(Boolean));
}
