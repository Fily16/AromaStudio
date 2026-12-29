import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Promotion } from '../../../../models/api.models';
import { imagenRespaldo } from '../../../nucleo/validar-contenido';
import { ImagenEditable } from '../../../nucleo/modelos';
import { CatalogoService } from '../../../nucleo/catalogo.service';
import { imagenPromo } from '../../../nucleo/perfumes';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { soles, plural } from '../../../nucleo/texto';
import { ImagenComponent } from '../../../ui/imagen.component';

/** Fotos de un pack: la de cada perfume; el recorte propio si ese perfume lo tiene. */
export function fotosDePack(p: Promotion, catalogo: CatalogoService): { nombre: string; imagen: ImagenEditable; ruta: (string | number)[] | null }[] {
  return p.items.map((it) => {
    const v = it.productId != null ? catalogo.perfumePorId(it.productId) : null;
    const imagen = v?.imagen ?? (it.imageUrl ? { src: it.imageUrl, alt: it.name, ancho: 700, alto: 700 } : imagenRespaldo(it.name));
    return { nombre: it.name, imagen, ruta: v ? v.ruta : null };
  });
}

/** Packs del negocio en el catálogo: cada uno es una caja abierta con sus perfumes. */
@Component({
  selector: 'n-packs',
  imports: [ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @for (p of promos(); track p.id) {
        @let fotos = de(p);
        <li><a [routerLink]="['/promocion', p.id]">
          <span class="caja" [style.--n]="fotos.length > 3 ? 3 : fotos.length || 1">
            @for (f of fotos.slice(0, 6); track $index) { <span><n-imagen [imagen]="f.imagen" alt="" apoyo="50% 100%" /></span> }
            @empty { <span><n-imagen [imagen]="portada(p)" alt="" /></span> }
          </span>
          <span class="n-t3">{{ p.name }}</span>
          <strong class="n-cifra">{{ soles(p.pricePen) }}</strong>
          <span class="n-chico">{{ plural(p.items.length, 'perfume', 'perfumes') }}, entrega inmediata@if (p.stockQty <= 0) {. Agotado} @else if (p.stockQty <= 5) {. {{ p.stockQty === 1 ? 'Queda 1' : 'Quedan ' + p.stockQty }}}</span>
        </a></li>
      } @empty { <li class="n-cuerpo nada">{{ t()['sin_promos'] || 'Hoy no hay promociones.' }} <a class="n-enlace" routerLink="/catalogo" [queryParams]="{ tipo: 'perfume' }">{{ t()['ver_perfumes'] || 'Ver perfumes' }}</a></li> }
    </ul>
  `,
  styles: `
    ul { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr)); gap: clamp(28px, 3vw, 44px) var(--n-hueco); }
    a { display: grid; gap: 8px; color: inherit; text-decoration: none; }
    .caja { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 2px; padding: 3px; background: var(--n-tinta); margin-bottom: 8px; }
    .caja > span { aspect-ratio: 3 / 4; padding: 14% 12% 0; background: var(--n-carton); overflow: hidden; transition: background var(--n-medio); }
    n-imagen { height: 100%; mix-blend-mode: multiply; transition: transform var(--n-largo) var(--n-salida); }
    @media (hover: hover) { a:hover n-imagen { transform: translateY(-4%); } a:hover .n-t3 { text-decoration: underline; text-underline-offset: .18em; } }
    strong { font-size: 2rem; } .nada { grid-column: 1 / -1; padding-block: 20px; }
  `,
})
export class PacksComponent {
  readonly promos = input.required<Promotion[]>();
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly t = computed(() => this.contenido.seccion('catalogo', 'resultados').textos);
  protected readonly soles = soles;
  protected readonly plural = plural;
  protected de(p: Promotion) { return fotosDePack(p, this.catalogo); }
  protected portada(p: Promotion): ImagenEditable { const s = imagenPromo(p); return s ? { src: s, alt: '', ancho: 700, alto: 700 } : imagenRespaldo(p.name); }
}
