import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { Product, Promotion } from '../../models/api.models';
import { CatalogoService } from './catalogo.service';
import { PerfumesService } from './perfumes.service';
import { BolsaService } from './bolsa.service';
import { CanalPerfume, Resultado, VistaProducto } from './modelos';
import { opcionesCanal, perfilOlfativo, promoAgotada, similaresDe, sugerenciasDe, variantesDe } from './perfumes';
import { eventoVerProducto } from './eventos';
import { VistosService } from './vistos.service';

export type EstadoFicha = 'cargando' | 'listo' | 'no-existe' | 'error';

/** Ficha de un perfume (/producto/:id). Por página: `providers: [FichaPerfumeStore]`. */
@Injectable()
export class FichaPerfumeStore {
  private api = inject(ApiService);
  private catalogo = inject(CatalogoService);
  private datos = inject(PerfumesService);
  private bolsa = inject(BolsaService);
  private vistos = inject(VistosService);

  readonly estado = signal<EstadoFicha>('cargando');
  readonly producto = signal<Product | null>(null);
  readonly vista = computed<VistaProducto | null>(() => {
    const p = this.producto();
    return p ? this.catalogo.desdePerfume(p) : null;
  });
  readonly perfil = computed(() => perfilOlfativo(this.producto()));
  private readonly relacionadosIds = signal<Product[]>([]);
  /** «Suele pedirse junto» (lo decide el backend). */
  readonly juntos = computed(() => this.relacionadosIds().map((p) => this.catalogo.desdePerfume(p)));
  readonly similares = computed(() => {
    const p = this.producto();
    return p ? similaresDe(p, this.datos.perfumes(), this.relacionadosIds().map((r) => r.id)).map((x) => this.catalogo.desdePerfume(x)) : [];
  });
  /** Otros tamaños del mismo perfume (vacío si solo hay uno). */
  readonly variantes = computed(() => {
    const p = this.producto();
    const v = p ? variantesDe(p, this.datos.perfumes()) : [];
    return v.length > 1 ? v.map((x) => this.catalogo.desdePerfume(x)) : [];
  });
  /** Para la pantalla «ya no está disponible». */
  readonly sugerencias = computed(() => sugerenciasDe(this.datos.perfumes()).map((p) => this.catalogo.desdePerfume(p)));

  readonly canales = computed(() => {
    const p = this.producto();
    return p ? opcionesCanal(p, this.datos.stockDe(p.id), this.datos.encargoAbierto()) : [];
  });
  /** null = el cliente todavía no eligió: se usa el mejor disponible (cambia solo si cierra el encargo). */
  private readonly elegido = signal<CanalPerfume | null>(null);
  readonly canal = computed(() => {
    const c = this.canales();
    return c.find((x) => x.canal === this.elegido() && x.disponible) ?? c.find((x) => x.disponible) ?? c[0] ?? null;
  });
  readonly precio = computed(() => this.canal()?.precio ?? null);
  readonly puedeComprar = computed(() => !!this.canal()?.disponible);

  private readonly pedida = signal(1);
  readonly cantidad = computed(() => Math.min(this.pedida(), Math.max(1, this.canal()?.tope ?? Infinity)));

  private idActual: number | null = null;
  private pedidos = new Subscription();

  constructor() {
    this.datos.cargar();
    inject(DestroyRef).onDestroy(() => this.pedidos.unsubscribe());
  }

  /** Llamar cada vez que cambia :id en la ruta. */
  cargar(id: number): void {
    this.pedidos.unsubscribe();
    this.pedidos = new Subscription();
    this.idActual = id;
    this.producto.set(null);
    this.relacionadosIds.set([]);
    this.pedida.set(1);
    this.elegido.set(null);
    if (!Number.isInteger(id) || id <= 0) { this.estado.set('no-existe'); return; }
    this.estado.set('cargando');
    this.pedidos.add(this.api.getProduct(id).subscribe({
      next: (p) => {
        this.producto.set(p);
        this.estado.set('listo');
        this.vistos.registrar(`perfume:${p.id}`);
        eventoVerProducto({ id: String(p.id), nombre: `${p.brand} - ${p.name}`, precio: this.precio() });
      },
      // 404 = ya no se vende; cualquier otro error = reintentar.
      error: (e) => this.estado.set(e?.status === 404 ? 'no-existe' : 'error'),
    }));
    this.pedidos.add(this.api.getRelated(id, 10).subscribe({
      next: (l) => this.relacionadosIds.set((l ?? []).filter((x) => x.id !== id)), error: () => { /* sin relacionados */ },
    }));
  }
  reintentar(): void { if (this.idActual != null) this.cargar(this.idActual); this.datos.reintentar(); }

  elegirCanal(canal: CanalPerfume): void {
    if (this.canales().some((c) => c.canal === canal && c.disponible)) this.elegido.set(canal);
  }

  /** Devuelve ok:false con el aviso cuando ya no hay más unidades. */
  cambiarCantidad(delta: number): Resultado {
    const tope = this.canal()?.tope ?? Infinity;
    if (delta > 0 && this.cantidad() >= tope) return { ok: false, motivo: 'sin-stock', mensaje: 'No hay más unidades en stock.' };
    this.pedida.set(Math.min(tope, Math.max(1, this.cantidad() + delta)));
    return { ok: true, mensaje: '' };
  }

  agregar(): Resultado {
    const v = this.vista(), c = this.canal();
    if (!v || !c) return { ok: false, motivo: 'no-disponible', mensaje: 'Este perfume no está disponible.' };
    const r = this.bolsa.agregar({ ...v, canales: this.canales() }, this.cantidad(), c.canal);
    if (r.ok) this.pedida.set(1);
    return r;
  }
}

/** Pack del negocio (/promocion/:id). Por página: `providers: [PromocionStore]`. */
@Injectable()
export class PromocionStore {
  private api = inject(ApiService);
  private bolsa = inject(BolsaService);

  readonly estado = signal<EstadoFicha>('cargando');
  readonly promo = signal<Promotion | null>(null);
  readonly agotada = computed(() => promoAgotada(this.promo()));
  private id = 0;

  cargar(id: number): void {
    this.id = id;
    this.promo.set(null);
    if (!Number.isInteger(id) || id <= 0) { this.estado.set('no-existe'); return; }
    this.estado.set('cargando');
    this.api.getPromotion(id).subscribe({
      next: (p) => { if (this.id === id) { this.promo.set(p); this.estado.set('listo'); } },
      error: (e) => { if (this.id === id) this.estado.set(e?.status === 0 || e?.status >= 500 ? 'error' : 'no-existe'); },
    });
  }
  reintentar(): void { this.cargar(this.id); }
  agregar(): Resultado {
    const p = this.promo();
    return p ? this.bolsa.agregarPromo(p) : { ok: false, motivo: 'no-disponible', mensaje: 'Promoción no disponible.' };
  }
}
