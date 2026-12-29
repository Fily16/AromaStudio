import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { ConsolidadoStateService } from '../../services/consolidado-state.service';
import { PerfumesService } from './perfumes.service';
import { Publicacion } from './modelos';
import { destinoBanner } from './perfumes';

const VISTO = 'promo_popup_seen'; // misma clave de siempre: quien ya lo cerró no lo vuelve a ver

/**
 * Ventana de promoción del inicio: una vez por sesión, al azar entre packs y banners del panel.
 * Espera a que carguen los dos y a que el cliente cierre el aviso del consolidado (nunca encimados).
 * Por página: `providers: [AvisoPromosStore]`.
 */
@Injectable()
export class AvisoPromosStore {
  private datos = inject(PerfumesService);
  private consolidado = inject(ConsolidadoStateService);
  private router = inject(Router);

  readonly visible = signal<Publicacion | null>(null);
  private decidido = false;
  private espera: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.datos.cargar();
    inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
    let espero = false;
    effect(() => {
      const listas = this.datos.publicacionesListas();
      const pubs = this.datos.publicaciones();
      const ocupado = this.consolidado.modalClaimed();
      if (this.decidido || !listas || !pubs.length) return;
      if (ocupado) { espero = true; return; }
      this.decidido = true;
      if (yaVisto()) return;
      untracked(() => {
        const elegido = pubs[Math.floor(Math.random() * pubs.length)];
        this.espera = setTimeout(() => this.visible.set(elegido), espero ? 800 : 1200);
      });
    });
  }

  cerrar(): void {
    this.visible.set(null);
    try { sessionStorage.setItem(VISTO, '1'); } catch { /* modo privado */ }
  }
  abrir(): void {
    const p = this.visible();
    this.cerrar();
    if (p) irAPublicacion(this.router, p);
  }
}

/** Lleva a donde apunta un pack o un banner del panel. */
export function irAPublicacion(router: Router, p: Publicacion): void {
  if (p.tipo === 'promo') { void router.navigate(['/promocion', p.promo.id]); return; }
  const d = destinoBanner(p.banner);
  if (d.externo) window.open(d.externo, '_blank', 'noopener');
  else void router.navigate(d.ruta, { queryParams: d.parametros });
}

function yaVisto(): boolean {
  try { return !!sessionStorage.getItem(VISTO); } catch { return false; }
}
