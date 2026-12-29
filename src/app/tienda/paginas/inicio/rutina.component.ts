import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { PasoRutina, Seccion } from '../../nucleo/modelos';
import { BotonComponent, ImagenComponent, tintaSobre } from '../../ui';
import { editorial } from './comun';

const FOTOS: Record<PasoRutina, ReturnType<typeof editorial> & { producto: string }> = {
  limpiar: {
    ...editorial('portada-agua-manos', 'Dos manos reciben un chorro de agua', '50% 50%'),
    producto: 'skin1004-light-cleansing-oil',
  },
  tratar: {
    ...editorial(
      'manos-serum-mejilla',
      'Mujer se aplica sérum transparente en la mejilla',
      '55% 50%',
    ),
    producto: 'anua-niacinamide-txa-serum',
  },
  hidratar: {
    ...editorial('manos-crema-dorso', 'Una mano extiende crema en el dorso de la otra', '45% 50%'),
    producto: 'skin1004-centella-soothing-cream',
  },
  proteger: {
    ...editorial('rutina-sol-lima', 'Mujer frente al mar de Lima', '55% 40%'),
    producto: 'tocobo-cotton-soft-sun-stick',
  },
};

/** 6. Los cuatro pasos como cuatro cajones: gente real arriba y, parado en el borde, el producto del paso. */
@Component({
  selector: 'n-inicio-rutina',
  imports: [BotonComponent, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="n-marco cabeza">
      <h2 class="n-t1">{{ s().titulo }}</h2>
      @for (a of s().acciones; track a.texto) {
        <a nBoton [routerLink]="ruta(a.destino).ruta">{{ a.texto }}</a>
      }
    </div>
    <ol tabindex="0" aria-label="Los cuatro pasos">
      @for (x of pasos(); track x.slug) {
        <li [style.--tono]="x.v.tono" [style.--letra]="x.letra">
          <a [routerLink]="'/catalogo'" [queryParams]="{ paso: x.slug }">
            <n-imagen class="foto" [imagen]="x.foto" encaje="cubrir" />
            <span class="pie"
              ><span
                ><b class="n-t2">{{ x.nombre }}</b
                ><small>{{ x.texto }}</small></span
              ></span
            >
            <n-imagen class="envase" [imagen]="x.v.imagen" alt="" apoyo="50% 100%" />
          </a>
        </li>
      }
    </ol>
  `,
  styles: `
    :host {
      display: block;
      padding-top: var(--n-aire);
    }
    .cabeza {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 22px;
      margin-bottom: clamp(24px, 3vw, 44px);
    }
    ol {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      list-style: none;
      padding: 0;
      height: 84svh;
      min-height: 540px;
      max-height: 900px;
    }
    a:not([nBoton]) {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      color: var(--letra);
      text-decoration: none;
      background: var(--tono);
      overflow: hidden;
    }
    .foto {
      flex: 1;
      min-height: 0;
      overflow: hidden;
      transition: transform var(--n-largo) var(--n-salida);
      transform-origin: 50% 0;
    }
    .pie {
      position: relative;
      z-index: 1;
      flex: none;
      height: 176px;
      padding: 20px 18px;
      background: var(--tono);
    }
    .pie > span {
      display: block;
      max-width: 62%;
    }
    small {
      display: block;
      margin-top: 10px;
      font-size: var(--n-t-chico);
      line-height: 1.3;
    }
    .envase {
      position: absolute;
      z-index: 2;
      right: 5%;
      bottom: 0;
      width: 34%;
      height: 48%;
      transition: transform var(--n-medio) var(--n-salida);
    }
    @media (hover: hover) {
      li a:hover .envase {
        transform: translateY(-4%);
      }
      li a:hover .foto {
        transform: scale(1.03);
      }
      li a:hover b {
        text-decoration: underline;
        text-decoration-thickness: 3px;
        text-underline-offset: 0.12em;
      }
    }
    li a:focus-visible {
      outline-offset: -6px;
    }
    @media (max-width: 1100px) {
      .pie {
        height: 200px;
      }
      b {
        font-size: 2.2rem;
      }
    }
    @media (max-width: 900px) {
      ol {
        display: flex;
        height: 74svh;
        min-height: 480px;
        overflow-x: auto;
        scroll-snap-type: x mandatory;
        scrollbar-width: none;
        overscroll-behavior-x: contain;
      }
      ol::-webkit-scrollbar {
        display: none;
      }
      li {
        flex: 0 0 80vw;
        max-width: 420px;
        scroll-snap-align: start;
      }
      .pie {
        height: 158px;
      }
      .cabeza {
        align-items: flex-start;
        flex-direction: column;
      }
    }
  `,
})
export class RutinaInicioComponent {
  readonly s = input.required<Seccion>();
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly pasos = computed(() =>
    this.catalogo.pasos().flatMap((p) => {
      const foto = FOTOS[p.slug];
      const v =
        this.catalogo.bellezaPorSlug(foto.producto) ??
        this.catalogo.belleza().find((x) => x.belleza!.paso === p.slug);
      return v ? [{ ...p, foto, v, letra: tintaSobre(v.tono) }] : [];
    }),
  );
  protected ruta(destino: string) {
    return this.contenido.destino({ texto: '', destino });
  }
}
