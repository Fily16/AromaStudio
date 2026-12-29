import { Injectable, computed, inject, signal } from '@angular/core';
import { alCambiarEnOtraPestana, guardar, leerGuardado } from './almacen';
import { ContenidoService } from './contenido.service';
import { ProductoBelleza } from './modelos';

const CLAVE = 'nurevia_piel_v1';

/**
 * Tipo de piel, preguntado UNA sola vez: se guarda aunque la persona lo omita. Solo ordena el catálogo; no esconde nada
 * ni sale en la dirección, en los enlaces ni en los eventos de TikTok/Meta.
 */
@Injectable({ providedIn: 'root' })
export class PielService {
  private contenido = inject(ContenidoService);
  /** null = todavía no respondió · '' = omitió o la quitó. */
  private readonly guardada = signal<string | null>(null);

  readonly opciones = computed(() => this.contenido.tienda().pieles);
  readonly respondida = computed(() => this.guardada() !== null);
  private readonly opcion = computed(() => this.opciones().find((o) => o.slug === this.guardada()) ?? null);
  /** 'grasa', 'mixta', 'normal', 'seca', 'sensible' o null. */
  readonly piel = computed(() => this.opcion()?.slug ?? null);
  /** «Piel mixta» o ''. */
  readonly nombre = computed(() => { const o = this.opcion(); return o ? `Piel ${o.nombre.toLowerCase()}` : ''; });

  constructor() {
    this.leer();
    alCambiarEnOtraPestana(CLAVE, () => this.leer());
  }

  elegir(slug: string): void { if (this.opciones().some((o) => o.slug === slug)) this.fijar(slug); }
  quitar(): void { this.fijar(''); }
  omitir(): void { this.fijar(''); }

  private fijar(piel: string): void { this.guardada.set(piel); guardar(CLAVE, { piel }); }
  private leer(): void {
    const p = (leerGuardado(CLAVE) as { piel?: unknown } | null)?.piel;
    this.guardada.set(typeof p === 'string' ? p : null);
  }
}

/** 0 = su ficha nombra esa piel · 1 = «todo tipo» · 2 = la ficha no lo indica · 3 = la ficha nombra otras. */
export function rangoPiel(p: ProductoBelleza | null, piel: string | null): number {
  if (!piel || !p) return 0;
  if (p.piel.includes(piel)) return 0;
  if (p.piel.includes('todo tipo')) return 1;
  return p.piel.length ? 3 : 2;
}
