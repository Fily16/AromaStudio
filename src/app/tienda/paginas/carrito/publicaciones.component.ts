import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PreferenciasService } from '../../movimiento/preferencias';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ImagenEditable, Publicacion } from '../../nucleo/modelos';
import { destinoBanner } from '../../nucleo/perfumes';
import { soles } from '../../nucleo/texto';
import { ImagenComponent } from '../../ui';

const A_LA_VISTA = 3;

/**
 * Packs y banners que el dueño edita en el panel. Cualquier página puede usarlo:
 *   <n-publicaciones titulo="También en la tienda" [lista]="perfumes.publicaciones()" />   packs + banners de promoción
 *   <n-publicaciones [lista]="perfumes.bannersPortada()" />                                banners de portada
 * Muestra hasta 3; si hay más, rotan cada 10 s (nunca con el cursor o el foco encima, ni con movimiento reducido).
 */
@Component({
  selector: 'n-publicaciones',
  imports: [ImagenComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (vistas().length) {
      <section [attr.aria-label]="titulo() || 'Promociones'" (pointerenter)="pausa.set(true)" (pointerleave)="pausa.set(false)" (focusin)="pausa.set(true)" (focusout)="pausa.set(false)">
        @if (titulo()) { <h2 class="n-t2 n-marco">{{ titulo() }}</h2> }
        <ul [class.cambiando]="cambiando()" [style.--n]="vistas().length">
          @for (p of vistas(); track clave(p)) {
            <li><button type="button" (click)="abrir(p)">
              <span class="fotos">@for (f of fotos(p); track $index) { <n-imagen [imagen]="f" alt="" [encaje]="p.tipo === 'promo' ? 'contener' : 'cubrir'" apoyo="50% 100%" /> }</span>
              <span class="n-t3">{{ p.tipo === 'promo' ? p.promo.name : p.banner.title || 'Ver promoción' }}</span>
              @if (detalle(p); as d) { <span class="detalle">{{ d }}</span> }
              @if (p.tipo === 'banner' && p.banner.ctaText) { <span class="cta"><b>{{ p.banner.ctaText }}</b></span> }
            </button></li>
          }
        </ul>
      </section>
    }
  `,
  styleUrl: './publicaciones.component.css',
})
export class PublicacionesComponent {
  readonly lista = input.required<Publicacion[]>();
  readonly titulo = input('');
  private catalogo = inject(CatalogoService);
  private router = inject(Router);
  private quieto = inject(PreferenciasService).quieto;
  private readonly giro = signal(0);
  protected readonly cambiando = signal(false);
  protected readonly pausa = signal(false);
  protected readonly vistas = computed(() => {
    const l = this.lista();
    return l.length <= A_LA_VISTA ? l : Array.from({ length: A_LA_VISTA }, (_, i) => l[(this.giro() + i) % l.length]);
  });

  constructor() {
    const reloj = setInterval(() => {
      if (this.lista().length <= A_LA_VISTA || this.pausa() || this.quieto() || document.hidden) return;
      this.cambiando.set(true);
      setTimeout(() => { this.giro.update((g) => g + 1); this.cambiando.set(false); }, 450);
    }, 10_000);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));
  }

  protected clave(p: Publicacion) { return p.tipo === 'promo' ? `p${p.promo.id}` : `b${p.banner.imageUrl}${p.banner.title}`; }
  protected fotos(p: Publicacion): ImagenEditable[] {
    if (p.tipo === 'promo') return this.catalogo.fotosPack(p.promo).slice(0, 4);
    const src = p.banner.imageUrl;
    return src ? [{ src, srcMovil: src, alt: '', ancho: 1600, alto: 1000 }] : [];
  }
  protected detalle(p: Publicacion): string {
    if (p.tipo === 'banner') return p.banner.subtitle ?? '';
    const n = p.promo.stockQty;
    return `Pack de ${p.promo.items.length}, ${soles(p.promo.pricePen)}.${n > 0 && n <= 5 ? (n === 1 ? ' Queda 1.' : ` Quedan ${n}.`) : ''}`;
  }
  /** Lleva a donde apunta el pack o el banner del panel. */
  protected abrir(p: Publicacion) {
    if (p.tipo === 'promo') { void this.router.navigate(['/promocion', p.promo.id]); return; }
    const d = destinoBanner(p.banner);
    if (d.externo) window.open(d.externo, '_blank', 'noopener');
    else void this.router.navigate(d.ruta, { queryParams: d.parametros });
  }
}
