import { Injectable, computed, inject, signal, untracked } from '@angular/core';
import { alCambiarEnOtraPestana, guardar, leerGuardado } from './almacen';
import { CatalogoService } from './catalogo.service';
import { clavesGuardadas } from './favoritos.service';
import { VistaProducto } from './modelos';

/** Últimas fichas abiertas en este navegador, la más reciente primero. */
@Injectable({ providedIn: 'root' })
export class VistosService {
  private static readonly CLAVE = 'nurevia_vistos_v1';
  private static readonly GUARDAR = 12;
  private catalogo = inject(CatalogoService);
  private readonly ids = signal<string[]>([]);

  /** Los que hoy existen. Los de perfumes aparecen cuando responde el servidor. */
  readonly productos = computed<VistaProducto[]>(() => this.ids().map((k) => this.catalogo.porId(k)).filter((v) => v !== null));

  constructor() {
    this.leer();
    alCambiarEnOtraPestana(VistosService.CLAVE, () => this.leer());
  }

  /** Al abrir una ficha: `vistos.registrar(v.clave)`. */
  registrar(clave: string): void {
    // Sin seguir la lista: con dos pestañas abiertas, cada una volvería a registrar la suya sin parar.
    untracked(() => {
      if (this.ids()[0] === clave) return;
      this.ids.set(clavesGuardadas([clave, ...this.ids()], VistosService.GUARDAR));
      guardar(VistosService.CLAVE, this.ids());
    });
  }
  /** Para la fila «Vistos recientemente», sin el producto que se está viendo. */
  otros(clave = '', max = 6): VistaProducto[] { return this.productos().filter((v) => v.clave !== clave).slice(0, max); }
  vaciar(): void { this.ids.set([]); guardar(VistosService.CLAVE, []); }

  private leer(): void { this.ids.set(clavesGuardadas(leerGuardado(VistosService.CLAVE), VistosService.GUARDAR)); }
}
