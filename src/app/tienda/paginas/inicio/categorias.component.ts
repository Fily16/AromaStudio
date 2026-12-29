import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ImagenComponent, tintaSobre } from '../../ui';

/** Seis espacios, seis categorías: la planta de la caja como entrada al catálogo. */
@Component({
  selector: 'n-inicio-categorias',
  imports: [ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Categorías">
      @for (c of puertas(); track c.slug) {
        <a [routerLink]="['/categoria', c.slug]" [style.--tono]="c.v.tono" [style.--letra]="c.letra"
          ><b class="n-t3">{{ c.nombre }}</b
          ><n-imagen [imagen]="c.v.imagen" alt="" apoyo="50% 100%"
        /></a>
      }
    </nav>
  `,
  styles: `
    :host {
      display: block;
      padding-top: 30px;
    }
    nav {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
    }
    a {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: min(46svh, 420px);
      padding: 18px 16px 0;
      background: var(--tono);
      color: var(--letra);
      text-decoration: none;
      overflow: hidden;
    }
    b {
      min-height: 2.2em;
    }
    n-imagen {
      height: 70%;
      transform: translateY(16%);
      transition: transform var(--n-medio) var(--n-salida);
    }
    @media (hover: hover) {
      a:hover n-imagen {
        transform: none;
      }
    }
    a:focus-visible {
      outline-offset: -8px;
    }
    a:focus-visible n-imagen {
      transform: none;
    }
    @media (max-width: 1000px) {
      nav {
        grid-template-columns: repeat(3, 1fr);
      }
      a {
        height: 26svh;
        min-height: 176px;
        padding: 12px 10px 0;
      }
      b {
        font-size: 1.0625rem;
        line-height: 1.1;
      }
    }
  `,
})
export class CategoriasInicioComponent {
  private catalogo = inject(CatalogoService);
  protected readonly puertas = computed(() =>
    this.catalogo
      .categorias()
      .filter((c) => c.slug !== 'perfumes')
      .flatMap((c) => {
        const v = this.catalogo
          .belleza()
          .filter((x) => x.belleza!.categoria === c.slug)
          .at(-1);
        return v ? [{ ...c, v, letra: tintaSobre(v.tono) }] : [];
      })
      .slice(0, 6),
  );
}
