import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { Seccion, VistaProducto } from '../../nucleo/modelos';
import { EscenaComponent, SecuenciaComponent, tramo } from '../../movimiento';
import {
  AgregarComponent,
  AvisosService,
  CubreDirective,
  EstrellaComponent,
  ImagenComponent,
  PrecioComponent,
  tintaSobre,
} from '../../ui';

/** Textura, producto del mismo tono que su escena y foto oficial mientras la escena no exista (tienda.json → texturas). */
const SALA: [textura: string, producto: string, foto: string, lisa: boolean, plano?: string][] = [
  ['gota', 'celimax-retinal-shot-booster', 'galeria-3', true],
  ['crema', 'skin1004-centella-soothing-cream', 'galeria-2', false],
  ['barra', 'tocobo-cica-cooling-sun-stick', 'galeria-3', false],
  ['capsulas', 'medicube-pdrn-collagen-capsule-cream', 'galeria-3', true],
];

/** 5. Lo que hay dentro: cada textura a pantalla completa; bajar pasa a la siguiente y tocar un nombre salta a ella. */
@Component({
  selector: 'n-inicio-texturas',
  imports: [
    AgregarComponent,
    CubreDirective,
    EscenaComponent,
    EstrellaComponent,
    ImagenComponent,
    PrecioComponent,
    RouterLink,
    SecuenciaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <n-escena #e="nEscena" [largo]="100 + sala().length * 36" [nCubre]="actual().plano">
      <div class="plano" [style.--letra]="actual().letra">
        @for (x of sala(); track x.slug; let i = $index) {
          <div
            class="capa"
            [class.puesta]="i <= cual()"
            [attr.aria-hidden]="i !== cual()"
            [style.background]="x.plano"
          >
            <n-secuencia
              #sec
              [nombre]="x.escena"
              encaje="cubrir"
              [foco]="[0.5, 0.6]"
              (cargada)="tenir(x.slug, $event.fondo)"
              [p]="avance(i)"
              [visible]="cerca(i)"
              [cuadroQuieto]="0.5"
              [alt]="'Textura en ' + x.nombre.toLowerCase()"
            />
            @if (!x.escena || sec.falta()) {
              <img
                [class.lisa]="x.lisa"
                [src]="x.foto"
                alt=""
                loading="lazy"
                [style.scale]="1 + avance(i) * 0.22"
              />
            }
          </div>
        }
        <div class="mandos n-marco">
          <h2 class="n-t3">{{ s().titulo }}</h2>
          <ul>
            @for (x of sala(); track x.slug; let i = $index) {
              <li>
                <button
                  type="button"
                  class="n-t1"
                  [attr.aria-current]="i === cual() ? 'true' : null"
                  (click)="elegida.set(i); e.irA((i + 0.45) / sala().length)"
                >
                  <n-estrella /><span>{{ x.nombre }}</span>
                </button>
              </li>
            }
          </ul>
          @for (a of s().acciones; track a.texto) {
            <a class="n-enlace" [routerLink]="ruta(a.destino).ruta">{{ a.texto }}</a>
          }
        </div>
        @for (x of [actual()]; track x.slug) {
          <article class="ficha" data-sin-flotante>
            <a [routerLink]="x.v.ruta"
              ><n-imagen [imagen]="x.v.imagen" alt="" apoyo="50% 100%" />
              <span
                ><small>{{ x.v.marca }}</small
                ><b>{{ x.v.nombreCorto }}</b
                ><n-precio [precio]="x.v.precio" [conSegundo]="false" /></span
            ></a>
            <n-agregar
              [etiqueta]="x.v.accion.texto + ': ' + x.v.nombreCorto"
              [cantidad]="bolsa.cantidadDe(x.v)"
              (agregar)="agregar(x.v)"
            />
          </article>
        }
      </div>
    </n-escena>
  `,
  styles: `
    :host {
      display: block;
      margin-top: var(--n-aire);
    }
    n-escena {
      --tope: calc(var(--n-encabezado-h) + var(--announce-h));
    }
    .plano {
      position: relative;
      height: calc(100svh - var(--tope));
      min-height: 520px;
      overflow: hidden;
    }
    .capa {
      position: absolute;
      inset: 0;
      overflow: hidden;
      clip-path: inset(100% 0 0);
      transition: clip-path 480ms var(--n-pliegue);
    }
    /* Cada textura sube y tapa la pantalla entera de una vez: el scroll nunca la deja a medias. */
    .capa.puesta {
      clip-path: inset(0);
    }
    .capa img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .capa .lisa {
      mix-blend-mode: multiply;
    }
    .mandos {
      position: absolute;
      inset: 0 auto 0 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding-block: clamp(18px, 4svh, 44px);
      color: var(--letra);
      transition: color var(--n-medio);
    }
    ul {
      list-style: none;
      padding: 0;
    }
    .mandos .n-enlace {
      align-self: flex-start;
      color: inherit;
      font-weight: 600;
      margin-top: 8px;
    }
    .mandos h2 {
      margin-bottom: auto;
    }
    .mandos button {
      display: block;
      min-height: 44px;
      padding: 0 0 0.06em;
      border: 0;
      background: none;
      color: inherit;
      text-align: left;
      cursor: pointer;
      opacity: 0.75;
      position: relative;
      font-size: clamp(3rem, 8.4vw, 8rem);
      line-height: 0.92;
      transition:
        opacity var(--n-medio),
        transform var(--n-medio) var(--n-salida);
    }
    .mandos button span {
      display: block;
      transition: transform var(--n-medio) var(--n-salida);
    }
    .mandos n-estrella {
      position: absolute;
      left: 0;
      top: 0.22em;
      font-size: 0.56em;
      transform: scale(0) rotate(-90deg);
      transition: transform var(--n-medio) var(--n-pliegue);
    }
    .mandos button:hover {
      opacity: 1;
    }
    .mandos [aria-current] {
      opacity: 1;
    }
    .mandos [aria-current] span {
      transform: translateX(0.68em);
    }
    .mandos [aria-current] n-estrella {
      transform: none;
    }
    .ficha {
      position: absolute;
      right: var(--n-margen);
      bottom: clamp(18px, 4svh, 44px);
      display: flex;
      align-items: flex-end;
      width: min(380px, calc(100vw - 32px));
      background: #fff;
      color: var(--n-tinta);
      animation: llega var(--n-medio) var(--n-salida);
    }
    @keyframes llega {
      from {
        transform: translateY(18%);
        opacity: 0;
      }
    }
    .ficha a {
      flex: 1;
      display: grid;
      grid-template-columns: 104px 1fr;
      gap: 14px;
      color: inherit;
      text-decoration: none;
    }
    .ficha n-imagen {
      background: var(--n-papel);
      height: 132px;
      padding: 12px 12px 0;
    }
    .ficha span {
      display: grid;
      align-content: center;
      gap: 3px;
      line-height: 1.15;
    }
    .ficha small {
      font-size: var(--n-t-minimo);
      color: var(--n-piedra);
    }
    .ficha b {
      font-weight: 600;
      font-stretch: var(--n-ancho-dato);
      font-size: 1.0625rem;
    }
    .ficha n-precio {
      margin-top: 5px;
    }
    /* Celular: nombres arriba, textura al medio y producto abajo; nada tapa la textura. */
    @media (max-width: 700px) {
      .plano {
        --nombre: clamp(44px, 5.7svh, 50px);
        --arriba: calc(14px + 26px + 8px + 4 * var(--nombre) + 48px);
      }
      .capa n-secuencia,
      .capa img {
        top: var(--arriba);
        height: calc(100% - var(--arriba) - 124px);
      }
      .mandos {
        inset: 0 0 auto;
        justify-content: flex-start;
        padding-block: 14px 0;
      }
      .mandos h2 {
        margin: 0 0 8px;
        line-height: 26px;
      }
      .mandos button {
        height: var(--nombre);
        padding: 0;
        font-size: calc(var(--nombre) * 1.04);
        line-height: 1;
      }
      .mandos .n-enlace {
        margin-top: 2px;
      }
      .ficha {
        inset: auto 0 0;
        width: auto;
      }
      .ficha n-imagen {
        height: 124px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .mandos button {
        opacity: 1;
      }
    }
  `,
})
export class TexturasInicioComponent {
  readonly s = input.required<Seccion>();
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  protected readonly bolsa = inject(BolsaService);
  private e = viewChild.required<EscenaComponent>('e');

  /** Con movimiento reducido no hay recorrido: el nombre tocado manda. */
  protected readonly elegida = signal(0);

  /** Cada escena trae el color de su fondo: el plano y el encabezado lo siguen, sin bordes a la vista. */
  private readonly fondos = signal<Record<string, string | undefined>>({});
  protected tenir(slug: string, fondo?: string) {
    this.fondos.update((f) => ({ ...f, [slug]: fondo }));
  }

  protected readonly sala = computed(() => {
    const texturas = this.catalogo.texturas();
    return SALA.flatMap(([slug, producto, foto, lisa, plano]) => {
      const v = this.catalogo.bellezaPorSlug(producto);
      const t = texturas.find((x) => x.slug === slug);
      const color = this.fondos()[slug] ?? plano ?? v?.tono ?? '';
      return v
        ? [
            {
              slug,
              nombre: t?.nombre ?? slug,
              escena: t?.escena ?? '',
              v,
              lisa,
              plano: color,
              letra: tintaSobre(color),
              foto: `contenido/img/productos/${producto}/${foto}.webp`,
            },
          ]
        : [];
    });
  });
  private readonly paso = computed(() =>
    this.e().quieta() ? this.elegida() + 0.45 : this.e().p() * this.sala().length,
  );
  protected readonly cual = computed(() =>
    Math.min(this.sala().length - 1, Math.floor(this.paso() + 0.12)),
  );
  protected readonly actual = computed(() => this.sala()[this.cual()] ?? this.sala()[0]);

  /** Avance propio de cada textura (acercamiento de cámara). */
  protected avance(i: number) {
    return tramo(this.paso(), i - 0.12, i + 1);
  }
  /** Se dibujan la actual y sus vecinas. */
  protected cerca(i: number) {
    return Math.abs(i - this.cual()) <= 1;
  }
  protected ruta(destino: string) {
    return this.contenido.destino({ texto: '', destino });
  }
  protected agregar(v: VistaProducto) {
    this.avisos.mostrar(this.bolsa.agregar(v), { texto: 'Ver mi caja', ruta: '/arma-tu-caja' });
  }
}
