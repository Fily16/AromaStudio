import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { Enlace, Seccion, VistaProducto } from '../../nucleo/modelos';
import { soles } from '../../nucleo/texto';
import { EscenaComponent, SecuenciaComponent, tramo } from '../../movimiento';
import { BotonComponent, CubreDirective, ImagenComponent, PlantaCajaComponent } from '../../ui';
import { elegir, frase } from './comun';

/** Los doce de la escena `caja`, de atrás hacia delante; mismo orden que p1…p12 en su escena.json. */
const ORDEN = [
  'skin1004-light-cleansing-oil',
  'skin1004-poremizing-deep-cleansing-foam',
  'dralthea-345-relief-cream',
  'beautyofjoseon-rice-milk',
  'beautyofjoseon-relief-sun',
  'tocobo-cica-cooling-sun-stick',
  'centellian24-madeca-cream-time-reverse',
  'celimax-pore-dark-spot-sunscreen',
  'anua-niacinamide-txa-serum',
  'celimax-retinal-shot-booster',
  'medicube-pdrn-pink-peptide-serum',
  'tocobo-cotton-soft-sun-stick',
];
const TONO = '#F2C230';
/** Reparto del scroll: se arma, entran los doce, baja la tapa y queda el sello. */
const ARMA = 0.18,
  LLENA = 0.72,
  CIERRA = 0.95;

/**
 * 2. La caja se arma, entran doce envases reales uno por uno mientras corre el recibo, y se cierra con el sello.
 * Mientras está quieta, la página pone los envases entre el fondo y el frente del render; al cerrar ya vienen dibujados.
 */
@Component({
  selector: 'n-inicio-llenar',
  imports: [
    BotonComponent,
    CubreDirective,
    EscenaComponent,
    ImagenComponent,
    PlantaCajaComponent,
    RouterLink,
    SecuenciaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <n-escena #e="nEscena" [largo]="300" [nCubre]="tono">
      <div class="plano">
        <div
          class="numero n-cifra"
          aria-hidden="true"
          [style.opacity]="cuantos() && !tapando() ? 1 : 0"
        >
          {{ cuantos() }}
        </div>

        <div class="caja" [style.--asienta]="asienta()">
          <n-secuencia
            #sec
            nombre="caja"
            [p]="cuadro()"
            [foco]="[0.3, 0]"
            [cuadroQuieto]="0.28"
            [alt]="alt()"
          />
          @if (sec.movido() || e.quieta()) {
            @if (sec.rect(); as r) {
              <div
                class="capas"
                aria-hidden="true"
                [class.fuera]="!quieta()"
                [style.left.px]="r.x"
                [style.top.px]="r.y"
                [style.width.px]="r.ancho"
                [style.height.px]="r.alto"
              >
                @for (x of envases(); track x.v.clave) {
                  <img
                    class="capa"
                    [src]="x.sombra"
                    alt=""
                    decoding="async"
                    [style.opacity]="x.luz"
                  />
                }
                @for (x of envases(); track x.v.clave) {
                  <span
                    class="envase"
                    [style.left.%]="x.x"
                    [style.top.%]="x.y"
                    [style.height.%]="x.alto"
                    [style.visibility]="x.t ? 'visible' : 'hidden'"
                    [style.transform]="
                      'translate(-50%, -100%) translateY(' +
                      x.cae +
                      'svh) rotate(' +
                      x.giro +
                      'deg)'
                    "
                    ><n-imagen [imagen]="x.v.imagen" alt="" apoyo="50% 100%"
                  /></span>
                }
                <img
                  class="capa"
                  [src]="'escenas/caja/' + (sec.enCelular() ? 'movil-' : '') + 'frente.webp'"
                  alt=""
                  decoding="async"
                />
              </div>
            }
          }
        </div>

        <div class="textos">
          <p class="n-t1" [class.ahora]="momento() === 0">{{ frase('vacia', 'Empieza vacía.') }}</p>
          <p class="n-t1" [class.ahora]="momento() === 1">
            {{ frase('mezcla', 'Mezcla lo que quieras.') }}
          </p>
          <h2 class="n-t1" [class.ahora]="momento() === 2">{{ s().titulo }}</h2>
        </div>

        <div class="cuenta" data-sin-flotante>
          @if (completa()) {
            <div class="compara">
              <p class="n-chico">
                {{ frase('promedio', 'Esta misma mezcla, promedio por unidad') }}
              </p>
              <p class="cifras">
                <span
                  ><b class="n-cifra">{{ comparacion().en6 }}</b
                  >{{ frase('en6', 'en cajas de 6') }}</span
                >
                <svg viewBox="0 0 40 20" aria-hidden="true">
                  <path d="M0 10h37M28 2l9 8-9 8" />
                </svg>
                <span class="doce"
                  ><strong class="n-cifra">{{ comparacion().en12 }}</strong
                  >{{ frase('en12', 'en caja de 12') }}</span
                >
              </p>
            </div>
          } @else {
            <ul class="recibo" aria-hidden="true">
              @for (v of ultimos(); track v.clave) {
                <li>
                  <span>{{ v.marca }} {{ v.nombreCorto }}</span
                  ><b>{{ precio(v) }}</b>
                </li>
              }
            </ul>
            <p class="conteo n-t3">{{ cuantos() }} de 12</p>
          }
          <n-planta [tamano]="12" [espacios]="enCaja()" aria-hidden="true" />
          @for (a of s().acciones; track a.texto) {
            <a
              nBoton
              estrella
              ancho
              [routerLink]="ruta(a).ruta"
              [queryParams]="ruta(a).parametros"
              >{{ a.texto }}</a
            >
          }
        </div>
      </div>
    </n-escena>
  `,
  styles: `
    :host {
      display: block;
    }
    n-escena {
      --tope: calc(var(--n-encabezado-h) + var(--announce-h));
      background: #f2c230;
      color: var(--n-tinta);
    }
    .plano {
      position: relative;
      height: calc(100svh - var(--tope));
      min-height: 500px;
      overflow: hidden;
    }
    .numero {
      position: absolute;
      left: -0.05em;
      bottom: -0.04em;
      font-weight: 700;
      font-stretch: 78%;
      letter-spacing: -0.065em;
      line-height: 0.74;
      font-size: min(122svh, 74vw);
      color: #fff;
      transition: opacity var(--n-medio);
    }
    /* La tapa entra por arriba del render, donde se desvanece: esa parte queda detrás del encabezado, y la caja
       baja un poco al cerrarse para que se vea entera. */
    .caja {
      position: absolute;
      inset: -11.8% 3% 0 -7%;
      transform: translateY(calc(var(--asienta) * 6%));
    }
    .capas {
      position: absolute;
    }
    .capas.fuera {
      visibility: hidden;
    }
    .fuera * {
      visibility: hidden !important;
    }
    .capa {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      max-width: none;
    }
    .envase {
      position: absolute;
      transform-origin: 50% 100%;
    }
    .envase n-imagen {
      height: 100%;
    }
    .textos {
      position: absolute;
      right: var(--n-margen);
      top: clamp(20px, 5svh, 56px);
      width: min(400px, 30vw);
      display: grid;
    }
    .textos > * {
      grid-area: 1 / 1;
      font-size: clamp(2.4rem, 4.5vw, 4.4rem);
      opacity: 0;
      transform: translateY(14px);
      transition:
        opacity 180ms,
        transform var(--n-medio) var(--n-salida);
    }
    .textos .ahora {
      opacity: 1;
      transform: none;
    }
    .recibo {
      list-style: none;
      padding: 0;
      margin-bottom: clamp(14px, 3svh, 30px);
    }
    .recibo li {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 8px 0;
      border-bottom: 1px solid #30302440;
      font-size: var(--n-t-chico);
      line-height: 1.25;
      animation: escribe 200ms var(--n-salida);
    }
    .recibo span {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .recibo b {
      font-weight: 640;
      white-space: nowrap;
    }
    @keyframes escribe {
      from {
        transform: translateY(-8px);
        opacity: 0;
      }
    }
    .cuenta {
      position: absolute;
      right: var(--n-margen);
      bottom: clamp(16px, 3.4svh, 36px);
      width: min(400px, 30vw);
    }
    .conteo {
      margin-bottom: 12px;
    }
    .compara {
      animation: escribe var(--n-medio) var(--n-salida);
    }
    .cifras {
      display: flex;
      align-items: flex-end;
      gap: 14px;
      margin: 12px 0 18px;
      white-space: nowrap;
    }
    .cifras span {
      display: grid;
      gap: 6px;
      font-size: var(--n-t-chico);
      line-height: 1.2;
    }
    .cifras b {
      font-size: clamp(1.9rem, 2.6vw, 2.5rem);
    }
    .cifras strong {
      font-size: clamp(3.4rem, 6vw, 5.8rem);
    }
    .cifras .doce {
      font-weight: 660;
    }
    .cifras svg {
      flex: none;
      width: 34px;
      margin-bottom: 1.85rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.5;
    }
    n-planta {
      --n-planta-vacio: #f2c230;
      margin-bottom: 14px;
    }
    @media (max-height: 760px) {
      .cifras strong {
        font-size: 3.4rem;
      }
    }
    @media (max-height: 680px) {
      .recibo {
        display: none;
      }
    }
    @media (max-width: 700px) {
      .numero {
        font-size: 118vw;
        bottom: auto;
        top: 9svh;
        left: -0.06em;
      }
      /* Igual que en PC: lo que se desvanece arriba del render queda detrás del encabezado. El titular va debajo. */
      .caja {
        --alto: min(122.3vw, (100% - 286px) * 1.13);
        inset: calc(var(--alto) * -0.115) 0 auto;
        height: var(--alto);
      }
      .textos {
        inset: auto 16px 196px;
        width: auto;
        align-items: end;
      }
      .textos > * {
        font-size: min(2.65rem, 10.9vw);
      }
      .recibo {
        display: none;
      }
      .cuenta {
        left: 16px;
        right: 16px;
        width: auto;
        bottom: 14px;
        display: grid;
        grid-template-columns: auto 1fr;
        column-gap: 14px;
        align-items: end;
      }
      .conteo {
        margin-bottom: 10px;
      }
      .compara {
        grid-column: 1 / -1;
      }
      .compara + n-planta {
        display: none;
      }
      .cifras {
        margin: 6px 0 12px;
      }
      .cifras strong {
        font-size: 3.6rem;
      }
      n-planta {
        width: 130px;
        justify-self: end;
        margin-bottom: 10px;
      }
      .cuenta a {
        grid-column: 1 / -1;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .textos p {
        display: none;
      }
      .textos h2 {
        opacity: 1;
        transform: none;
      }
    }
  `,
})
export class LlenarComponent {
  readonly s = input.required<Seccion>();
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private e = viewChild.required<EscenaComponent>('e');
  private sec = viewChild.required<SecuenciaComponent>('sec');
  protected readonly tono = TONO;

  private readonly doce = computed(() => elegir(this.catalogo.belleza(), ORDEN, 12));
  private readonly p = computed(() => (this.e().quieta() ? LLENA : this.e().p()));

  /** Avance dentro de la secuencia: arma hasta el tramo quieto, espera ahí, y sigue con la tapa. */
  protected readonly cuadro = computed(() => {
    const d = this.sec().datos();
    const n = this.sec().cuadros();
    if (!d || n < 2) return 0;
    const [q0, q1] = (this.sec().enCelular() ? d.movil : d.pc).quietos ?? [n, n];
    const c = this.abierta()
      ? 1 + (q0 - 1) * tramo(this.p(), 0, ARMA)
      : q1 + 1 + (n - q1 - 1) * tramo(this.p(), LLENA, CIERRA);
    return (c - 1) / (n - 1);
  });
  protected readonly abierta = computed(() => this.p() <= LLENA);
  /** Con la tapa en camino el número grande se va: no asoma por detrás. */
  protected readonly tapando = computed(() => this.p() > LLENA + 0.03);
  /** 0..1 después de que la tapa entró entera al cuadro. */
  protected readonly asienta = computed(() =>
    tramo(this.p(), LLENA + (CIERRA - LLENA) * 0.18, LLENA + (CIERRA - LLENA) * 0.38),
  );
  /** Solo con la caja armada y quieta calzan las capas de la página. */
  protected readonly quieta = computed(() => this.abierta() && this.p() >= ARMA);

  /** Cada envase cae con el scroll; `t` es su caída (1 = apoyado). Dos o tres van en el aire a la vez. */
  private caida(i: number) {
    return this.e().quieta() ? 1 : tramo(tramo(this.p(), ARMA, LLENA - 0.03) * 12.6, i, i + 1.5);
  }
  protected readonly envases = computed(() => {
    const d = this.sec().datos();
    const anclas = this.sec().anclas();
    const cel = this.sec().enCelular();
    return this.doce().flatMap((v, i) => {
      const id = `p${i + 1}`;
      const a = anclas[id];
      if (!a) return [];
      const o = d?.productos?.[id];
      const t = this.caida(i);
      const nn = String(i + 1).padStart(2, '0');
      return [
        {
          v,
          t,
          x: a[1],
          y: a[2],
          alto: a[3],
          giro: ((cel ? o?.giroMovil : null) ?? o?.giro ?? 0) + (1 - t) * (i % 2 ? 16 : -16),
          cae: (t * t - 1) * 80,
          luz: tramo(t, 0.6, 1),
          sombra: `escenas/caja/${cel ? 'movil-' : ''}sombras/${nn}.webp`,
        },
      ];
    });
  });

  protected readonly cuantos = computed(
    () => this.doce().filter((_, i) => this.caida(i) >= 0.98).length,
  );
  protected readonly completa = computed(() => this.cuantos() >= 12);
  protected readonly momento = computed(() => (this.completa() ? 2 : this.cuantos() ? 1 : 0));
  private readonly dentro = computed(() => this.doce().slice(0, this.cuantos()));
  protected readonly enCaja = computed(() => this.dentro().map((v) => v.belleza!));
  protected readonly ultimos = computed(() => this.dentro().slice(-3).reverse());
  protected readonly alt = computed(() => this.sec().datos()?.alt ?? '');

  private media(vs: VistaProducto[], caja: 'caja6' | 'caja12') {
    return soles(Math.round(vs.reduce((t, v) => t + v.belleza!.precios[caja], 0) / vs.length));
  }
  /** Solo con las doce dentro: los mismos productos a precio de caja de 6 y de caja de 12. */
  protected readonly comparacion = computed(() => ({
    en6: this.media(this.doce(), 'caja6'),
    en12: this.media(this.doce(), 'caja12'),
  }));

  protected precio(v: VistaProducto) {
    return soles(v.belleza!.precios.caja6);
  }
  protected frase(clave: string, respaldo: string) {
    return frase(this.s(), clave, respaldo);
  }
  protected ruta(a: Enlace) {
    return this.contenido.destino(a);
  }
}
