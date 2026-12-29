import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { calcularGanancia } from '../../nucleo/ganancia.service';
import { Seccion, TamanoCaja } from '../../nucleo/modelos';
import { leerPrecio, soles } from '../../nucleo/texto';
import { BotonComponent, ImagenComponent, SelectorCajaComponent } from '../../ui';
import { editorial, frase } from './comun';

/** 8. Para quien vende: la cuenta se hace aquí mismo, con el precio que escribe la persona. */
@Component({
  selector: 'n-inicio-negocio',
  imports: [BotonComponent, ImagenComponent, RouterLink, SelectorCajaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="n-oscuro">
      <n-imagen class="foto" [imagen]="foto" encaje="cubrir" />
      <div class="cuenta" data-sin-flotante>
        <h2 class="n-t1">{{ s().titulo }}</h2>
        <label
          >Producto
          <select [value]="slug()" (change)="slug.set($any($event.target).value)">
            @for (v of catalogo.belleza(); track v.clave) {
              <option [value]="v.belleza!.slug" [selected]="v.belleza!.slug === slug()">
                {{ v.marca }} {{ v.nombreCorto }}
              </option>
            }
          </select>
        </label>
        <div class="tam"><n-selector-caja [(tamano)]="tamano" [producto]="producto()" /></div>
        <label class="precio"
          >{{ frase('precio', 'Tu precio de venta por unidad') }}
          <span
            >S/
            <input
              inputmode="decimal"
              autocomplete="off"
              [value]="escrito()"
              (input)="escrito.set($any($event.target).value)"
              placeholder="0"
              aria-describedby="n-cuenta"
          /></span>
        </label>
        <dl id="n-cuenta" aria-live="polite">
          <div>
            <dt>Inviertes</dt>
            <dd class="n-cifra">{{ dinero(r().inversion) }}</dd>
          </div>
          <div>
            <dt>Vendes</dt>
            <dd class="n-cifra">{{ dinero(r().ingreso) }}</dd>
          </div>
          <div class="queda">
            <dt>Te queda</dt>
            <dd class="n-cifra">{{ dinero(r().ganancia) }}</dd>
          </div>
        </dl>
        <p class="n-chico">
          {{
            r().ganancia === null
              ? frase('falta', 'Escribe tu precio de venta para ver la ganancia.')
              : frase('nota', 'No incluye tus gastos de envío ni de publicidad.')
          }}
        </p>
        @for (a of s().acciones; track a.texto) {
          <a nBoton="papel" [routerLink]="ruta(a.destino).ruta">{{ a.texto }}</a>
        }
      </div>
    </section>
  `,
  styles: `
    section {
      display: grid;
      grid-template-columns: 1fr 1fr;
      background: var(--n-tinta);
      color: var(--n-papel);
    }
    .foto {
      height: 100%;
      min-height: calc(100svh - var(--n-encabezado-h));
      position: relative;
    }
    .cuenta {
      display: grid;
      align-content: center;
      gap: 22px;
      padding: clamp(40px, 5vw, 84px) var(--n-margen) clamp(40px, 5vw, 84px) clamp(24px, 5vw, 84px);
      max-width: 860px;
    }
    h2 {
      max-width: 8.6em;
      margin-bottom: 8px;
    }
    label {
      display: grid;
      gap: 6px;
      font-size: var(--n-t-chico);
      color: #dcd4ca;
    }
    select,
    input {
      width: 100%;
      min-height: 52px;
      border: 0;
      border-bottom: 2px solid var(--n-papel);
      border-radius: 0;
      background: transparent;
      color: var(--n-papel);
      font: 560 1.1875rem/1.2 var(--n-letra);
      padding: 0;
    }
    option {
      color: var(--n-tinta);
      background: #fff;
    }
    .tam {
      --n-tinta: #f6f0ea;
      --n-papel: #303024;
      --n-caja-fondo: transparent;
    }
    .precio span {
      display: flex;
      align-items: baseline;
      gap: 10px;
      border-bottom: 2px solid var(--n-papel);
      font: 660 clamp(2.4rem, 4vw, 3.6rem)/1 var(--n-letra);
      font-stretch: 84%;
      color: var(--n-papel);
    }
    .precio input {
      border: 0;
      font: inherit;
      font-stretch: inherit;
      min-height: 68px;
      letter-spacing: -0.03em;
      outline: none !important;
      box-shadow: none !important;
    }
    .precio input::placeholder {
      color: #f6f0ea55;
    }
    .precio span:focus-within {
      box-shadow: 0 3px 0 var(--n-papel);
    }
    dl {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
    }
    dl div {
      padding: 4px 0 2px;
    }
    dl div + div {
      border-left: 1px solid #f6f0ea40;
      padding-left: 16px;
    }
    dt {
      font-size: var(--n-t-chico);
      color: #dcd4ca;
      margin-bottom: 9px;
    }
    dd {
      margin: 0;
      font-size: clamp(1.7rem, 3.1vw, 2.9rem);
    }
    .queda dd {
      color: #ffd98f;
    }
    a[nBoton] {
      justify-self: start;
    }
    @media (max-width: 900px) {
      section {
        grid-template-columns: 1fr;
      }
      .foto {
        min-height: 0;
        height: 40svh;
      }
      .cuenta {
        padding: 32px var(--n-margen) 44px;
      }
    }
  `,
})
export class NegocioComponent {
  readonly s = input.required<Seccion>();
  protected readonly catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly foto = editorial(
    'negocio-mostrador',
    'Mujer revisando un pedido en su celular junto a cajas color oliva',
    '50% 45%',
  );
  protected readonly slug = signal('celimax-pore-dark-spot-sunscreen');
  protected readonly tamano = signal<TamanoCaja>(12);
  protected readonly escrito = signal('');
  protected readonly producto = computed(
    () =>
      (this.catalogo.bellezaPorSlug(this.slug()) ?? this.catalogo.belleza()[0])?.belleza ?? null,
  );
  protected readonly r = computed(() => {
    const p = this.producto();
    return calcularGanancia(
      p ? [{ producto: p, cantidad: this.tamano(), precioVenta: leerPrecio(this.escrito()) }] : [],
      this.tamano(),
    );
  });
  protected dinero(n: number | null) {
    return n === null ? '·' : soles(n);
  }
  protected frase(c: string, r: string) {
    return frase(this.s(), c, r);
  }
  protected ruta(destino: string) {
    return this.contenido.destino({ texto: '', destino });
  }
}
