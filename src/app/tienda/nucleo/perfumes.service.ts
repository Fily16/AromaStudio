import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { ConsolidadoStateService } from '../../services/consolidado-state.service';
import { Banner, Product, Promotion } from '../../models/api.models';
import { conPrecio, publicaciones, puedeStock } from './perfumes';

/**
 * Datos de perfumes del backend, compartidos por todas las páginas (una sola descarga).
 * Si el backend tarda o falla, `estado` lo dice y el resto de la tienda sigue igual.
 */
@Injectable({ providedIn: 'root' })
export class PerfumesService {
  private api = inject(ApiService);
  readonly consolidado = inject(ConsolidadoStateService);

  private static readonly VIGENCIA_MS = 60_000;

  private readonly crudos = signal<Product[]>([]);
  readonly estado = signal<'inicial' | 'cargando' | 'listo' | 'error'>('inicial');
  readonly stock = signal<Record<number, number>>({});
  /** 'listo' solo con respuesta del backend: distingue «no hay stock» de «no se sabe». */
  readonly estadoStock = signal<'inicial' | 'listo' | 'error'>('inicial');
  readonly promociones = signal<Promotion[]>([]);
  readonly estadoPromociones = signal<'inicial' | 'listo' | 'error'>('inicial');
  readonly bannersPromo = signal<Banner[]>([]);
  readonly banners = signal<Banner[]>([]);
  /** true cuando ya respondieron (bien o mal) promociones y configuración. */
  readonly publicacionesListas = signal(false);

  /** Perfumes que se pueden mostrar (con precio). */
  readonly perfumes = computed(() => this.crudos().filter(conPrecio));
  readonly publicaciones = computed(() => publicaciones(this.promociones(), this.bannersPromo()));
  /** Banners grandes de «Portada» que se editan en el panel, listos para `<n-publicaciones>`. */
  readonly bannersPortada = computed(() => publicaciones([], this.banners()));
  /** ¿Se aceptan encargos ahora? (abierto por defecto si no se conoce el estado). */
  readonly encargoAbierto = computed(() => this.consolidado.open());

  private ultimaCarga = 0;
  private stockEn = 0;
  private publicacionesEn = 0;

  /** Pide los datos si no están o si pasó 1 minuto. Se puede llamar desde cualquier página sin costo. */
  cargar(): void {
    const ahora = Date.now();
    if (this.estado() !== 'cargando' && ahora - this.ultimaCarga > PerfumesService.VIGENCIA_MS) {
      if (this.estado() !== 'listo') this.estado.set('cargando');
      this.ultimaCarga = ahora;
      this.api.getProducts({ onlyAvailable: true }).subscribe({
        next: (p) => { this.crudos.set(Array.isArray(p) ? p : []); this.estado.set('listo'); },
        // Si ya había perfumes en pantalla se conservan: un corte no vacía el catálogo.
        error: () => { this.ultimaCarga = 0; if (this.estado() !== 'listo') this.estado.set('error'); },
      });
    }
    this.cargarStock();
    if (ahora - this.publicacionesEn > PerfumesService.VIGENCIA_MS) {
      this.publicacionesEn = ahora;
      let faltan = 2;
      const listo = () => { if (--faltan === 0) this.publicacionesListas.set(true); };
      this.api.getActivePromotions().subscribe({
        next: (p) => { this.promociones.set(p ?? []); this.estadoPromociones.set('listo'); listo(); },
        error: () => { this.publicacionesEn = 0; if (this.estadoPromociones() !== 'listo') this.estadoPromociones.set('error'); listo(); },
      });
      this.api.getPublicConfig().subscribe({
        next: (c) => { this.banners.set(c?.banners ?? []); this.bannersPromo.set(c?.promos ?? []); listo(); },
        error: () => { this.publicacionesEn = 0; listo(); },
      });
    }
  }

  cargarStock(forzar = false): void {
    const ahora = Date.now();
    if (!forzar && ahora - this.stockEn <= PerfumesService.VIGENCIA_MS) return;
    this.stockEn = ahora;
    this.api.getRetailStock().subscribe({
      next: (s) => { this.stock.set(s || {}); this.estadoStock.set('listo'); },
      error: () => { this.stockEn = 0; if (this.estadoStock() !== 'listo') this.estadoStock.set('error'); },
    });
  }

  reintentar(): void {
    this.ultimaCarga = 0;
    this.stockEn = 0;
    this.publicacionesEn = 0;
    this.cargar();
  }

  stockDe(id: number): number {
    return this.stock()[id] || 0;
  }

  comprable(p: Product): boolean {
    return puedeStock(p, this.stockDe(p.id)) || (conPrecio(p) && this.encargoAbierto());
  }
}
