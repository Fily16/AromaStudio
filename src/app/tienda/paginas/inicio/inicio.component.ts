import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContenidoService } from '../../nucleo/contenido.service';
import { CubreDirective, EncabezadoService, usarEncabezado } from '../../ui';
import { usarSeo } from '../../ui/seo';
import { CategoriasInicioComponent } from './categorias.component';
import {
  CierreComponent,
  MarcasInicioComponent,
  PerfumesInicioComponent,
} from './finales.component';
import { LlenarComponent } from './llenar.component';
import { NegocioComponent } from './negocio.component';
import { PielesComponent } from './pieles.component';
import { PortadaComponent } from './portada.component';
import { ProductosComponent } from './productos.component';
import { ReversoComponent } from './reverso.component';
import { RutinaInicioComponent } from './rutina.component';
import { TexturasInicioComponent } from './texturas.component';

const TONO_PORTADA = '#BFE3B4';

/**
 * Inicio: la página es una caja que se abre. El orden y la visibilidad salen de tienda.json → paginas.inicio.
 * «caminos» vive dentro de la portada, las categorías van pegadas a los productos; «pieles» va después de «caja» si el contenido no la trae.
 */
@Component({
  selector: 'n-inicio',
  imports: [
    CategoriasInicioComponent,
    CierreComponent,
    CubreDirective,
    LlenarComponent,
    MarcasInicioComponent,
    NegocioComponent,
    PerfumesInicioComponent,
    PielesComponent,
    PortadaComponent,
    ProductosComponent,
    ReversoComponent,
    RutinaInicioComponent,
    TexturasInicioComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (s of secciones(); track s.id) {
      @switch (s.id) {
        @case ('portada') {
          <n-inicio-portada
            [s]="s"
            [nCubre]="tono"
            [style.--n-tono]="tono"
            (logoALaVista)="encabezado.poner({ logo: !$event })"
          />
        }
        @case ('caja') {
          <n-inicio-llenar [s]="s" />
          @if (!conPieles()) {
            <n-inicio-pieles />
          }
        }
        @case ('pieles') {
          <n-inicio-pieles />
        }
        @case ('productos') {
          <n-inicio-productos [s]="s" />
          <n-inicio-categorias />
        }
        @case ('texturas') {
          <n-inicio-texturas [s]="s" />
        }
        @case ('rutina') {
          <n-inicio-rutina [s]="s" />
        }
        @case ('ingredientes') {
          <n-inicio-reverso [s]="s" />
        }
        @case ('negocio') {
          <n-inicio-negocio [s]="s" />
        }
        @case ('perfumes') {
          <n-inicio-perfumes [s]="s" />
        }
        @case ('marcas') {
          <n-inicio-marcas [s]="s" />
        }
        @case ('cierre') {
          <n-inicio-cierre [s]="s" />
        }
      }
    }
  `,
  styles: `
    :host {
      --n-aire: clamp(60px, 7.5vw, 124px);
      display: block;
    }
  `,
})
export class InicioComponent {
  private contenido = inject(ContenidoService);
  protected readonly tono = TONO_PORTADA;
  protected readonly secciones = computed(() => this.contenido.secciones('inicio'));
  protected readonly conPieles = computed(() =>
    this.contenido.tienda().paginas.inicio.secciones.some((s) => s.id === 'pieles'),
  );
  protected readonly encabezado = inject(EncabezadoService);
  constructor() {
    usarEncabezado({ tono: TONO_PORTADA, logo: false, sostener: true });
    usarSeo('inicio');
  }
}
