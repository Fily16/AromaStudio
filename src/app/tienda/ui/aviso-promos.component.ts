import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { cdnImage } from '../../shared/img.util';
import { AvisoPromosStore } from '../nucleo/aviso-promos.store';
import { CatalogoService } from '../nucleo/catalogo.service';
import { soles } from '../nucleo/texto';
import { BotonComponent } from './boton.component';
import { HojaDirective } from './hoja.directive';
import { ImagenComponent } from './imagen.component';

/** Ventana de promociones del panel, solo en la lista de perfumes (App decide dónde): una vez por sesión y nunca encima del aviso del consolidado (lo decide el store). */
@Component({
  selector: 'n-aviso-promos',
  imports: [BotonComponent, HojaDirective, ImagenComponent],
  providers: [AvisoPromosStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (vista(); as v) {
      <dialog [nHoja]="true" (cerrada)="s.cerrar()" aria-labelledby="n-promo">
        @if (v.banner) {
          <!-- Entero: los banners del panel suelen llevar texto dentro de la imagen. -->
          <img [src]="v.banner" alt="" (error)="$any($event.target).remove()" />
        }
        @if (v.fotos.length) {
          <div class="fotos">
            @for (f of v.fotos; track $index) {
              <n-imagen [imagen]="f" alt="" apoyo="50% 100%" />
            }
          </div>
        }
        <div class="texto">
          <h2 id="n-promo" class="n-t2">{{ v.titulo }}</h2>
          @if (v.detalle) {
            <p class="n-cuerpo">{{ v.detalle }}</p>
          }
          <button type="button" nBoton ancho (click)="s.abrir()">{{ v.boton }}</button>
          <button type="button" class="n-enlace" (click)="s.cerrar()">Seguir mirando</button>
        </div>
      </dialog>
    }
  `,
  styles: `
    dialog {
      margin: auto;
      padding: 0;
      border: 0;
      width: min(440px, calc(100vw - 32px));
      max-height: 92dvh;
      overflow: auto;
      background: #fff;
      color: var(--n-tinta);
    }
    dialog[open] {
      animation: abre var(--n-largo) var(--n-pliegue);
      transform-origin: 50% 0;
    }
    @keyframes abre {
      from {
        transform: perspective(1100px) rotateX(-60deg);
        opacity: 0;
      }
    }
    dialog::backdrop {
      background: #303024b8;
    }
    .fotos {
      display: flex;
      height: min(260px, 36dvh);
      padding: 22px 6% 0;
      background: var(--n-papel);
    }
    img {
      display: block;
      width: 100%;
      height: auto;
      max-height: 46dvh;
      object-fit: contain;
      background: var(--n-papel);
    }
    .fotos n-imagen {
      flex: 1;
      min-width: 0;
      height: 100%;
    }
    .texto {
      display: grid;
      gap: 12px;
      padding: 26px 24px 14px;
    }
    .texto [nBoton] {
      margin-top: 8px;
    }
    .n-enlace {
      justify-self: center;
      min-height: 44px;
      border: 0;
      background: none;
      font: inherit;
      cursor: pointer;
    }
  `,
})
export class AvisoPromosComponent {
  protected readonly s = inject(AvisoPromosStore);
  private catalogo = inject(CatalogoService);
  constructor() {
    // Irse de la página con la ventana abierta también cuenta como verla.
    inject(DestroyRef).onDestroy(() => {
      if (this.s.visible()) this.s.cerrar();
    });
  }
  protected readonly vista = computed(() => {
    const p = this.s.visible();
    if (!p) return null;
    if (p.tipo === 'promo') {
      return {
        banner: '',
        fotos: this.catalogo.fotosPack(p.promo).slice(0, 4),
        titulo: p.promo.name,
        detalle: `Pack de ${p.promo.items.length}, ${soles(p.promo.pricePen)}`,
        boton: 'Ver el pack',
      };
    }
    const { imageUrl, title, subtitle, ctaText } = p.banner;
    return {
      banner: imageUrl ? cdnImage(imageUrl, 900) : '',
      fotos: [],
      titulo: title || 'Promoción',
      detalle: subtitle ?? '',
      boton: ctaText || 'Ver promoción',
    };
  });
}
