import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

/** Dónde está la persona respecto de los perfumes: sus promociones y el aviso del encargo solo salen ahí. */
@Injectable({ providedIn: 'root' })
export class ZonaPerfumesService {
  private router = inject(Router);
  private readonly url = signal(this.router.url);
  /** La lista de perfumes: catálogo filtrado o su categoría. */
  readonly enLista = computed(() => /^\/(categoria\/perfumes|catalogo\?(.*&)?tipo=perfume)/.test(this.url()));
  /** Cualquier página de perfumes: la lista, una ficha o un pack. */
  readonly dentro = computed(() => this.enLista() || /^\/(producto|promocion)\//.test(this.url()));
  constructor() {
    this.router.events.subscribe((e) => { if (e instanceof NavigationEnd) this.url.set(e.urlAfterRedirects); });
  }
}
