import { EnvironmentProviders, Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Observable, of } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { ConsolidadoStateService } from '../../services/consolidado-state.service';
import { Product, Promotion } from '../../models/api.models';
import ENVIOS from '../../../../public/contenido/envios.json';
import TIENDA from '../../../../public/contenido/tienda.json';
import { ContenidoService, TIENDA_INICIAL } from './contenido.service';
import { leerTienda } from './validar-contenido';
import { CostosEnvioService, leerCostos } from './costos-envio';

/** Montaje común de las pruebas del núcleo (solo lo usan los *.spec.ts). */
export function perfume(id: number, extra: Partial<Product> = {}): Product {
  return {
    id, sku: `S${id}`, brand: 'Lattafa', name: `Perfume ${id}`, ml: 100, category: 'women', available: true, imageUrl: 'https://x.pe/a.jpg',
    wholesalePricePen: 90, stockPricePen: 105, retailPricePen: null, isNew: false, isHighlighted: false, gtin: null, ...extra,
  } as Product;
}
export function pack(id: number, productIds: number[], stockQty = 2): Promotion {
  return {
    id, name: `Pack ${id}`, imageUrl: null, pricePen: 200, profitPen: 0, stockQty, validUntil: null, active: true,
    items: productIds.map((productId) => ({ productId, name: 'x', imageUrl: null })),
  };
}

/** Hoy todo tiene precio: así se prueba uno que se consulta. Llamar después de `montar()`. */
export function enConsulta(slug: string): void {
  TestBed.inject(ContenidoService)['todos'].update((l) => l.map((p) => (p.slug === slug ? { ...p, venta: 'consultar' as const, precios: { ...p.precios, unidad: null } } : p)));
}

/** Con el interruptor `precioFijo` de envios.json en ese valor, esté como esté el archivo. `montar()` lo enciende. */
export function precioFijo(si: boolean): void { TestBed.inject(CostosEnvioService).costos.set(leerCostos({ ...ENVIOS, precioFijo: si })); }

export interface Montaje { productos?: Observable<Product[]>; stock?: Record<number, number>; promos?: Promotion[]; api?: Partial<ApiService>; abierto?: boolean; consolidado?: Partial<ConsolidadoStateService>; providers?: (Provider | EnvironmentProviders)[] }

/** La tienda con todos los interruptores apagados: cada prueba prende el suyo. */
const tiendaApagada = () => { const t = leerTienda(TIENDA).tienda; return { ...t, palancas: Object.fromEntries(Object.keys(t.palancas).map((k) => [k, false])) as typeof t.palancas }; };

export function montar(m: Montaje = {}) {
  try { localStorage.clear(); sessionStorage.clear(); } catch { /* jsdom */ }
  const abierto = signal(m.abierto ?? true);
  const api: Partial<ApiService> = {
    getProducts: () => m.productos ?? of([]),
    getRetailStock: () => of(m.stock ?? {}),
    getActivePromotions: () => of(m.promos ?? []),
    getPublicConfig: () => of({ yapeNumber: '', exchangeRate: 3.5, minOrderUsd: 0 }),
    getCartCrossSell: () => of([]),
    getRelated: () => of([]),
    ...m.api,
  };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: ApiService, useValue: api },
      { provide: ConsolidadoStateService, useValue: { open: abierto, modalClaimed: signal(false), ...m.consolidado } },
      { provide: TIENDA_INICIAL, useFactory: tiendaApagada },
      ...(m.providers ?? []),
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  precioFijo(true);
  return { abierto, http };
}
