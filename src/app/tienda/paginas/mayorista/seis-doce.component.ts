import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { EscenaComponent } from '../../movimiento';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { soles } from '../../nucleo/texto';
import { ImagenComponent } from '../../ui';
import { txt } from '../servicio-comun/textos';
import { surtido } from './hoja';

/**
 * «6 o 12: qué cambia». Con el scroll, la caja de 6 se despliega en una de 12 y el precio de CADA espacio baja.
 * Son productos y precios reales; el promedio es el de todo el catálogo de belleza.
 */
@Component({
  selector: 'n-seis-doce',
  imports: [EscenaComponent, ImagenComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <n-escena #e="nEscena" [largo]="260" style="--tope: calc(var(--n-encabezado-h) + var(--announce-h))">
      <div class="tabla" [class.doce]="e.p() >= corte" [class.quieta]="e.quieta()">
        <div class="cabeza">
          <h2 class="n-t2">{{ seccion().titulo }}</h2>
          <p class="n-cuerpo">{{ seccion().texto }}</p>
        </div>
        <div class="caja" role="img" [attr.aria-label]="descripcion()">
          <span class="numero n-cifra" aria-hidden="true">6</span>
          @for (mitad of mitades(); track $index) {
            <div class="mitad" [class.guardada]="$index === 1 && e.tramo(.18, corte) === 0" [class.solapa]="$index === 1" [style.--giro]="$index === 1 ? 1 - e.tramo(.18, corte) : 0">
              @for (c of mitad; track c.slug) {
                <div class="espacio" [style.background]="c.tono" [style.--i]="c.i">
                  <n-imagen [imagen]="c.imagen" alt="" apoyo="50% 100%" />
                  <span class="precio n-cifra"><span class="seis">{{ c.seis }}</span><span class="doce">{{ c.doce }}</span></span>
                </div>
              }
            </div>
          }
        </div>
        <div class="cifras">
          <p class="una" [class.apagada]="e.p() >= corte && !e.quieta()"><span>Caja de 6</span><b class="n-cifra">{{ promedios().seis }}</b><span>cada una, en promedio</span></p>
          <p class="otra" [class.apagada]="e.p() < corte"><span>Caja de 12</span><b class="n-cifra">{{ promedios().doce }}</b><span>cada una, en promedio</span></p>
          <p class="ahorro" [class.apagada]="e.p() < corte"><b class="n-t3">{{ ahorro() }}</b><span class="n-chico">{{ nota() }}</span></p>
        </div>
      </div>
    </n-escena>
  `,
  styles: `
    :host { display: block; background: var(--n-papel); }
    .tabla { --lado: min((100vw - 2 * var(--n-margen)) / 6, (100svh - var(--n-encabezado-h) - var(--announce-h, 0px) - 300px) / 2);
      height: 100%; min-height: inherit; display: flex; flex-direction: column; justify-content: space-between; gap: 18px; padding: clamp(20px, 4vh, 44px) var(--n-margen); }
    .cabeza { display: flex; align-items: baseline; justify-content: space-between; gap: 32px; }
    .caja { position: relative; display: flex; width: max-content; perspective: 1800px; }
    .mitad { display: grid; grid-template-columns: repeat(3, var(--lado)); background: var(--n-tinta); gap: 1px; }
    .solapa { transform-origin: 0 50%; transform: rotateY(calc(var(--giro) * -92deg)); margin-left: 3px; box-shadow: 0 0 0 3px var(--n-tinta); }
    .mitad:first-of-type { box-shadow: 0 0 0 3px var(--n-tinta); position: relative; z-index: 1; }
    .guardada { visibility: hidden; }
    /* El lugar que ocupará la otra mitad: mientras tanto dice de cuántas es la caja. */
    .numero { position: absolute; left: calc(var(--lado) * 3); top: 0; width: calc(var(--lado) * 3); height: calc(var(--lado) * 2); display: grid; place-items: center; font-size: calc(var(--lado) * 2.5); line-height: 1; color: var(--n-carton); }
    .espacio { position: relative; height: var(--lado); overflow: hidden; }
    .espacio n-imagen { position: absolute; inset: 9% 10% 0; }
    .precio { position: absolute; left: 0; bottom: 0; height: 1.62em; padding-inline: .5em; overflow: hidden; background: var(--n-papel); color: var(--n-tinta); font-size: clamp(1.05rem, .75rem + .85vw, 1.7rem); line-height: 1.62em; transition: background var(--n-corto) calc(var(--i) * 34ms), color var(--n-corto) calc(var(--i) * 34ms); }
    .precio span { display: block; transition: transform var(--n-medio) var(--n-pliegue) calc(var(--i) * 34ms); }
    .doce .precio { background: var(--n-tinta); color: var(--n-papel); }
    .doce .precio span { transform: translateY(-100%); }
    .cifras { display: grid; grid-template-columns: auto auto 1fr; gap: 12px clamp(28px, 5vw, 88px); align-items: end; }
    .cifras p { transition: opacity var(--n-medio), transform var(--n-medio) var(--n-salida); }
    .cifras span { display: block; font-size: var(--n-t-chico); }
    .cifras .n-cifra { display: block; font-size: clamp(3rem, 1.6rem + 4.6vw, 6.4rem); margin-block: 6px 8px; }
    .una.apagada { opacity: .5; } .una.apagada .n-cifra { text-decoration: line-through; text-decoration-thickness: .06em; }
    .otra.apagada, .ahorro.apagada { opacity: 0; transform: translateY(18%); }
    .ahorro { justify-self: end; max-width: 25em; } .ahorro b { display: block; margin-bottom: 8px; text-wrap: balance; }
    @media (max-width: 700px) {
      .tabla { --lado: min((100vw - 2 * var(--n-margen) - 2px) / 3, (100svh - var(--n-encabezado-h) - var(--announce-h, 0px) - 296px) / 4); padding-block: 20px 26px; gap: 12px; }
      .cabeza { display: block; } .cabeza p { margin-top: 6px; font-size: var(--n-t-chico); }
      .caja { flex-direction: column; align-self: center; }
      .numero { left: 0; top: calc(var(--lado) * 2); }
      .solapa { transform-origin: 50% 0; transform: rotateX(calc(var(--giro) * 92deg)); margin: 3px 0 0; }
      .precio { font-size: 1.05rem; }
      .cifras { grid-template-columns: 1fr 1fr; gap: 8px 16px; min-height: 132px; }
      .cifras .n-cifra { font-size: 2.6rem; margin-block: 2px 4px; }
      .cifras span { font-size: var(--n-t-minimo); }
      .ahorro { grid-column: 1 / -1; justify-self: start; } .ahorro b { font-size: 1.125rem; margin-bottom: 2px; }
    }
    @media (max-height: 640px) and (min-width: 701px) { .cabeza p, .ahorro span { display: none; } .cifras .n-cifra { font-size: 3rem; } }
  `,
})
export class SeisDoceComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  protected readonly corte = 0.52;
  protected readonly seccion = computed(() => this.contenido.seccion('mayorista', 'tamanos'));
  private readonly todos = computed(() => this.catalogo.paraCaja().map((v) => v.belleza!));
  private readonly doce = computed(() => surtido(this.todos(), 12));
  protected readonly mitades = computed(() => {
    const c = this.doce().map((p, i) => ({ slug: p.slug, i, tono: p.tono, imagen: p.recorte, seis: soles(p.precios.caja6), doce: soles(p.precios.caja12) }));
    return [c.slice(0, 6), c.slice(6)];
  });
  protected readonly promedios = computed(() => {
    const t = this.todos();
    const m = (k: 'caja6' | 'caja12') => soles(Math.round(t.reduce((s, p) => s + p.precios[k], 0) / (t.length || 1)));
    return { seis: m('caja6'), doce: m('caja12') };
  });
  private readonly suma = computed(() => this.doce().reduce((s, p) => s + p.precios.caja6 - p.precios.caja12, 0));
  protected readonly ahorro = computed(() => `Ahorras ${soles(this.suma())} en esta caja de 12`);
  protected readonly nota = computed(() => txt(this.seccion(), 'nota', 'Son los mismos 12 productos, con el precio de caja de 6 y con el de 12.'));
  protected readonly descripcion = computed(() => `Doce productos distintos. ${this.doce().map((p) => `${p.nombreCorto}: ${soles(p.precios.caja6)} en caja de 6, ${soles(p.precios.caja12)} en caja de 12`).join('. ')}.`);
}
