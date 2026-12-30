import { Injectable, computed, inject, signal } from '@angular/core';
import { alCambiarEnOtraPestana, guardar, leerGuardado } from './almacen';
import { ContenidoService } from './contenido.service';
import { ProductoBelleza } from './modelos';

const CLAVE = 'nurevia_piel_v1';
/** «No lo sé»: va primero lo que su ficha marca para todo tipo de piel, sin aviso para piel sensible. */
export const NO_SE = 'todo tipo';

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
  /** 'grasa', 'mixta', 'normal', 'seca', 'sensible', `NO_SE` o null. */
  readonly piel = computed(() => (this.guardada() === NO_SE ? NO_SE : this.opcion()?.slug ?? null));
  /** «Piel mixta» o ''. */
  readonly nombre = computed(() => { if (this.guardada() === NO_SE) return 'Todo tipo de piel'; const o = this.opcion(); return o ? `Piel ${o.nombre.toLowerCase()}` : ''; });

  constructor() {
    this.leer();
    alCambiarEnOtraPestana(CLAVE, () => this.leer());
  }

  elegir(slug: string): void { if (slug === NO_SE || this.opciones().some((o) => o.slug === slug)) this.fijar(slug); }
  quitar(): void { this.fijar(''); }
  omitir(): void { this.fijar(''); }

  private fijar(piel: string): void { this.guardada.set(piel); guardar(CLAVE, { piel }); }
  private leer(): void {
    const p = (leerGuardado(CLAVE) as { piel?: unknown } | null)?.piel;
    this.guardada.set(typeof p === 'string' ? p : null);
  }
}

/** 0 = su ficha nombra esa piel · 1 = «todo tipo» · 2 = la ficha no lo indica · 3 = la ficha nombra otras · 4 = piel sensible y la marca pide probarlo antes. */
export function rangoPiel(p: ProductoBelleza | null, piel: string | null): number {
  if (!piel || !p) return 0;
  if (piel === 'sensible' && p.avisoSensible) return 4;
  if (piel === NO_SE && p.avisoSensible) return 2;
  if (p.piel.includes(piel)) return 0;
  if (p.piel.includes('todo tipo')) return 1;
  return p.piel.length ? 3 : 2;
}

export interface EfectoPiel { sirven: number; total: number; primero: boolean; cambia: boolean; propio: boolean }
/** Qué hizo la piel con la lista: cuántos sirven y, si nada se movió, por qué. `piel`: «piel seca». */
export function frasePiel({ sirven: n, total, primero, cambia, propio }: EfectoPiel, piel: string): string {
  if (!total) return '';
  if (total === 1) return n ? `Sirve para ${piel}.` : `Su ficha no indica ${piel}.`;
  if (!n) return `Ninguna de estas ${total} fichas indica ${piel}.`;
  const todos = n === total, cuantos = todos ? `Los ${total} sirven para ${piel}` : `${n} de ${total} ${n === 1 ? 'sirve' : 'sirven'} para ${piel}`;
  if (propio) return `${cuantos}. La lista sigue en el orden que elegiste.`;
  if (cambia) return cuantos + (todos ? '; primero, los que la nombran en su ficha.' : primero ? n === 1 ? ' y va primero.' : ' y van primero.' : '.');
  return cuantos + (todos ? ': por eso la lista no cambia.' : primero ? ` y ya ${n === 1 ? 'iba' : 'iban'} primero: por eso la lista no cambia.` : '.');
}
