import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContenidoService } from '../../nucleo/contenido.service';
import { PasoDirective } from '../../movimiento';
import { ImagenComponent } from '../../ui';
import { editorial, frase } from './comun';

/** 3. Seis espacios, seis personas: la misma planta de la caja, que se cierra mientras se baja. */
@Component({
  selector: 'n-inicio-pieles',
  imports: [ImagenComponent, PasoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="n-t1 n-marco">
      <span>{{ uno() }}</span> <span>{{ dos() }}</span>
    </h2>
    <div class="planta" nPaso [empieza]="0.95" [termina]="0.12">
      @for (f of fotos; track f.alt) {
        <div
          class="espacio"
          [style.--x]="($index % 3) - 1"
          [style.--y]="$index < 3 ? -1 : 1"
          [style.--mx]="$index % 2 ? 1 : -1"
          [style.--my]="floor($index / 2) - 1"
          [style.--tono]="f.tono"
        >
          <n-imagen
            [imagen]="f"
            encaje="cubrir"
            [style.scale]="f.zoom === 1 ? null : f.zoom"
            [style.transform-origin]="f.foco"
          />
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding-top: var(--n-aire);
      overflow: hidden;
    }
    h2 {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0 var(--n-hueco);
      margin-bottom: clamp(28px, 4vw, 60px);
    }
    h2 span {
      max-width: 7.6em;
    }
    h2 span + span {
      text-align: right;
    }
    .planta {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      height: 82svh;
      min-height: 520px;
      --abre: calc(1 - var(--p, 1));
    }
    .espacio {
      overflow: hidden;
      background: var(--tono);
      transform: translate(
        calc(var(--x) * var(--abre) * 7vw),
        calc(var(--y) * var(--abre) * 7vh + var(--abre) * 6vh)
      );
    }
    n-imagen {
      height: 100%;
    }
    @media (max-width: 700px) {
      h2 {
        flex-direction: column;
      }
      h2 span + span {
        text-align: left;
      }
      .planta {
        grid-template-columns: 1fr 1fr;
        grid-template-rows: repeat(3, 1fr);
        height: 80svh;
      }
      .espacio {
        transform: translate(
          calc(var(--mx) * var(--abre) * 9vw),
          calc(var(--my) * var(--abre) * 6vh + var(--abre) * 5vh)
        );
      }
    }
  `,
})
export class PielesComponent {
  private contenido = inject(ContenidoService);
  private s = computed(() => this.contenido.seccion('inicio', 'pieles'));
  protected readonly uno = computed(() => frase(this.s(), 'uno', 'Ninguna piel es igual.'));
  protected readonly dos = computed(() => frase(this.s(), 'dos', 'Ninguna caja tampoco.'));
  protected readonly floor = Math.floor;
  protected readonly fotos = [
    {
      ...editorial(
        'portada-mascarilla',
        'Mujer con mascarilla de arcilla rosada en nariz y mejillas',
        '45% 42%',
      ),
      tono: '#F0929C',
      zoom: 1,
    },
    {
      ...editorial('rutina-lavado', 'Hombre lavándose la cara con espuma blanca', '55% 32%'),
      tono: '#D9CFC4',
      zoom: 1,
    },
    {
      ...editorial(
        'rutina-aceite-masaje',
        'Mujer de cabello canoso masajeándose las mejillas con aceite',
        '50% 40%',
      ),
      tono: '#D8CDC0',
      zoom: 1.05,
    },
    {
      ...editorial('rutina-hombre-crema', 'Hombre poniéndose crema en el pómulo', '40% 40%'),
      tono: '#303024',
      zoom: 1,
    },
    {
      ...editorial(
        'portada-tres-personas',
        'Mujer joven de cabello rizado mirando a la cámara',
        '80% 36%',
      ),
      src: 'contenido/img/editorial/portada-tres-personas.webp',
      ancho: 2000,
      alto: 1125,
      tono: '#CFC6BB',
      zoom: 2,
    },
    {
      ...editorial(
        'rutina-protector-pomulo',
        'Película fina de protector solar en barra sobre el pómulo',
        '50% 50%',
      ),
      tono: '#8A5B3C',
      zoom: 1,
    },
  ];
}
