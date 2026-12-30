import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of, timeout } from 'rxjs';
import { distritoEscrito, DISTRITOS_LIMA } from '../../data/distritos-lima';
import { ContenidoService } from './contenido.service';
import { EnvioService } from './envio.service';

/** `producto`: el slug de belleza.json o, si no está ahí, el nombre tal cual. */
export interface FotoCliente { ruta: string; producto: string; ciudad: string }
export interface OpinionCliente { nombre: string; ciudad: string; producto: string; estrellas: number; texto: string }
export interface Clientes { fotos: FotoCliente[]; opiniones: OpinionCliente[] }

const texto = (x: unknown): x is string => typeof x === 'string' && !!x.trim();
const lista = (x: unknown) => (Array.isArray(x) ? x.filter((i) => i && typeof i === 'object') : []) as Record<string, unknown>[];

/** Lo que esté incompleto no sale: ni una foto sin ciudad ni una opinión sin nombre. */
export function leerClientes(json: unknown): Clientes {
  const j = (json ?? {}) as Record<string, unknown>;
  return {
    fotos: lista(j['fotos']).filter((f) => texto(f['ruta']) && texto(f['producto']) && texto(f['ciudad'])) as unknown as FotoCliente[],
    opiniones: lista(j['opiniones']).filter((o) => texto(o['nombre']) && texto(o['ciudad']) && texto(o['texto']) && Number.isInteger(o['estrellas']) && +(o['estrellas'] as number) >= 1 && +(o['estrellas'] as number) <= 5)
      .map((o) => ({ ...o, producto: texto(o['producto']) ? o['producto'] : '' })) as unknown as OpinionCliente[],
  };
}

export const deLima = (ciudad: string) => /^(lima|callao|surco)\b/i.test(ciudad.trim()) || DISTRITOS_LIMA.includes(distritoEscrito(ciudad));

/** Primero las del mismo producto y, después, las de quien vive como él: Lima o provincia. El resto, en su orden. */
export function cercanas<T extends { producto: string; ciudad: string }>(l: readonly T[], slug: string, lima: boolean | null): T[] {
  const vale = (x: T) => (slug && x.producto === slug ? 2 : 0) + (lima !== null && deLima(x.ciudad) === lima ? 1 : 0);
  return [...l].sort((a, b) => vale(b) - vale(a));
}

/** Fotos y opiniones de pedidos recibidos (`public/contenido/clientes.json`). Con el interruptor `clientesReales` apagado no se pide ni se muestra nada. */
@Injectable({ providedIn: 'root' })
export class ClientesService {
  private http = inject(HttpClient);
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  private readonly leido = signal<Clientes>({ fotos: [], opiniones: [] });
  private readonly si = computed(() => this.contenido.palanca('clientesReales'));

  constructor() {
    let pedido = false;
    effect(() => {
      if (!this.si() || pedido) return;
      pedido = true;
      this.http.get<unknown>('contenido/clientes.json').pipe(timeout(10_000), catchError(() => of(null))).subscribe((j) => this.leido.set(leerClientes(j)));
    });
  }

  para(slug = ''): Clientes {
    if (!this.si()) return { fotos: [], opiniones: [] };
    const lima = this.envio.destino() ? !this.envio.aProvincia() : null, { fotos, opiniones } = this.leido();
    return { fotos: cercanas(fotos, slug, lima), opiniones: cercanas(opiniones, slug, lima) };
  }
}
