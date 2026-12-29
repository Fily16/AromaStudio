import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConsolidadoStateService } from '../../../services/consolidado-state.service';
import { openWhatsApp } from '../../../shared/whatsapp.util';
import { CajaService } from '../../nucleo/caja.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { Enlace, Seccion } from '../../nucleo/modelos';
import {
  BotonComponent,
  PlantaCajaComponent,
  TarjetaProductoComponent,
  plazoCorto,
} from '../../ui';
import { frase } from './comun';

/** 9. Perfumes: papel, sin color vivo; con el cierre real del encargo si lo hay. */
@Component({
  selector: 'n-inicio-perfumes',
  imports: [BotonComponent, RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (lista().length) {
      <section [style.--n]="lista().length">
        <div class="cabeza">
          <h2 class="n-t1">{{ s().titulo }}</h2>
          <p class="n-cuerpo">{{ s().texto }}</p>
          @if (cs.open() && cs.remainingMs(); as ms) {
            <p class="n-cuerpo cierre">
              El pedido de perfumes cierra en <b>{{ plazo(ms) }}</b>
            </p>
          }
          @for (a of s().acciones; track a.texto) {
            <a nBoton [routerLink]="ruta(a).ruta" [queryParams]="ruta(a).parametros">{{
              a.texto
            }}</a>
          }
        </div>
        <div class="n-estante">
          @for (v of lista(); track v.clave) {
            <n-tarjeta [producto]="v" />
          }
        </div>
      </section>
    }
  `,
  styles: `
    section {
      display: grid;
      grid-template-columns: 1fr calc(var(--n) * 22.2vw);
      background: var(--n-papel);
    }
    .cabeza {
      display: grid;
      align-content: space-between;
      justify-items: start;
      gap: 18px;
      padding: clamp(40px, 5vw, 84px) var(--n-margen);
    }
    .cabeza h2 {
      max-width: 7em;
    }
    .cabeza p:first-of-type {
      margin-top: auto;
    }
    .cierre b {
      font-variant-numeric: tabular-nums;
      font-weight: 640;
    }
    .n-estante {
      grid-template-columns: repeat(var(--n), minmax(0, 1fr));
      background: #fff;
      border: 0;
    }
    @media (max-width: 900px) {
      .n-estante {
        grid-template-columns: repeat(min(var(--n), 2), minmax(0, 1fr));
      }
      .n-estante > :nth-child(3) {
        display: none;
      }
      section {
        grid-template-columns: 1fr;
      }
      .cabeza {
        gap: 14px;
      }
    }
  `,
})
export class PerfumesInicioComponent {
  readonly s = input.required<Seccion>();
  protected readonly cs = inject(ConsolidadoStateService);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  /** Con el encargo cerrado, solo los de entrega inmediata; si hay menos de tres, la fila se acomoda. */
  protected readonly lista = computed(() =>
    this.catalogo
      .destacadosPerfumes()
      .filter((v) => v.comprable)
      .slice(0, 3),
  );
  protected readonly plazo = plazoCorto;
  protected ruta(e: Enlace) {
    return this.contenido.destino(e);
  }
}

/** 10. Las marcas en una sola frase y, debajo, la caja de quien está mirando. */
@Component({
  selector: 'n-inicio-marcas',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="n-marco">
      <h2 class="n-t3">{{ s().titulo }}</h2>
      <p>
        @for (m of marcas(); track m.slug) {
          <a [routerLink]="['/marca', m.slug]">{{ m.nombre }}</a>{{ $last ? '.' : ', ' }}
        }
      </p>
      @for (a of s().acciones; track a.texto) {
        <a class="n-enlace" [routerLink]="ruta(a).ruta">{{ a.texto }}</a>
      }
    </section>
  `,
  styles: `
    section {
      padding-block: var(--n-aire);
    }
    p {
      font: 640 clamp(2.4rem, 6.4vw, 6.6rem)/1 var(--n-letra);
      font-stretch: var(--n-ancho-titular);
      letter-spacing: -0.035em;
      margin: 20px 0 26px;
      text-wrap: balance;
    }
    p a {
      color: inherit;
      text-decoration: none;
      white-space: nowrap;
    }
    p a:hover {
      text-decoration: underline;
      text-decoration-thickness: 0.06em;
      text-underline-offset: 0.1em;
    }
    .n-enlace {
      font-weight: 560;
    }
  `,
})
export class MarcasInicioComponent {
  readonly s = input.required<Seccion>();
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly marcas = computed(() => this.catalogo.marcas().filter((m) => m.belleza > 0));
  protected ruta(e: Enlace) {
    return this.contenido.destino(e);
  }
}

@Component({
  selector: 'n-inicio-cierre',
  imports: [BotonComponent, PlantaCajaComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <div class="n-marco cabeza">
        <h2 class="n-t1">{{ titular() }}</h2>
        <div>
          <p class="n-cuerpo">{{ s().texto }}</p>
          @for (a of s().acciones; track a.texto) {
            @let d = ruta(a);
            @if (d.interna) {
              <a nBoton estrella [routerLink]="d.ruta" [queryParams]="d.parametros">{{
                caja.llenos() ? 'Ver mi caja' : a.texto
              }}</a>
            } @else {
              <a
                nBoton="linea"
                [href]="d.href"
                target="_blank"
                rel="noopener"
                (click)="escribir($event, a)"
                >{{ a.texto }}</a
              >
            }
          }
        </div>
      </div>
      <a
        class="planta"
        routerLink="/arma-tu-caja"
        [attr.aria-label]="
          'Abrir Arma tu caja: ' + caja.llenos() + ' de ' + caja.tamano() + ' espacios llenos'
        "
        ><n-planta [tamano]="caja.tamano()" [espacios]="caja.espacios()" fotos aria-hidden="true"
      /></a>
    </section>
  `,
  styles: `
    /* La caja de quien mira, con el verde de la portada: vacía o como la dejó. */
    section {
      display: grid;
      grid-template-columns: 7fr 5fr;
      align-items: stretch;
      background: #bfe3b4;
    }
    .cabeza {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 26px;
      padding-block: clamp(34px, 4vw, 64px);
    }
    h2 {
      max-width: 7.6em;
    }
    .cabeza div {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      max-width: 460px;
    }
    p {
      width: 100%;
    }
    .planta {
      display: grid;
      align-items: center;
      padding: clamp(34px, 4vw, 64px) var(--n-margen);
    }
    n-planta {
      --n-planta-vacio: #bfe3b4;
      transition: transform var(--n-medio) var(--n-salida);
    }
    @media (hover: hover) {
      .planta:hover n-planta {
        transform: translateY(-1.5%);
      }
    }
    a.planta:focus-visible {
      outline-offset: -8px;
    }
    @media (max-width: 900px) {
      section {
        grid-template-columns: 1fr;
      }
      .cabeza {
        padding-bottom: 6px;
      }
      .planta {
        padding-top: 20px;
      }
    }
  `,
})
export class CierreComponent {
  readonly s = input.required<Seccion>();
  protected readonly caja = inject(CajaService);
  private contenido = inject(ContenidoService);
  protected readonly titular = computed(() => {
    if (!this.caja.llenos()) return frase(this.s(), 'vacia', this.s().titulo);
    if (this.caja.completa()) return frase(this.s(), 'completa', 'Tu caja está completa');
    const f = this.caja.faltan();
    return f === 1
      ? frase(this.s(), 'falta', 'Te falta 1')
      : frase(this.s(), 'faltan', 'Te faltan {n}').replace('{n}', String(f));
  });
  protected ruta(e: Enlace) {
    return this.contenido.destino(e);
  }
  protected escribir(ev: Event, a: Enlace) {
    if (a.destino !== 'whatsapp') return;
    ev.preventDefault();
    openWhatsApp(a.mensaje, { content_name: 'WhatsApp inicio' });
  }
}
