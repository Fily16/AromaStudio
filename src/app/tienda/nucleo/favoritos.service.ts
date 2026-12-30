import { Injectable, computed, inject, signal } from '@angular/core';
import { CatalogoService } from './catalogo.service';
import { alCambiarEnOtraPestana, guardar, leerGuardado } from './almacen';

/** Claves de producto guardadas ('belleza:<slug>', 'perfume:<id>'): sin repetidas ni basura. */
export const clavesGuardadas = (v: unknown, max: number): string[] =>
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

  /** Volvió con algo guardado de otro día: «Guardaste 3 productos». */
  private readonly habiaAlAbrir: boolean;
  readonly volvio = computed(() => (this.habiaAlAbrir ? this.total() : 0));

  constructor() {
    const leer = () => this.ids.set(clavesGuardadas(leerGuardado(FavoritosService.CLAVE), 200));
    leer();
    this.habiaAlAbrir = this.ids().length > 0;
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
