import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CatalogoService, ListadoCatalogo } from '../../nucleo/catalogo.service';
import { CajaService } from '../../nucleo/caja.service';
import { TamanoCaja } from '../../nucleo/modelos';
import { EscenaComponent, RevelaDirective } from '../../movimiento';
import {
  AcordeonComponent, AgregarComponent, AvisosService, BarraCompraComponent, BotonComponent, EstrellaComponent, FavoritoComponent, CompararComponent,
  FiltrosActivosComponent, LogoComponent, MigasComponent, PanelFiltrosComponent, PlantaCajaComponent, PrecioComponent, SelectorCajaComponent, TarjetaProductoComponent, TonoDirective,
} from '../../ui';

/** Muestrario interno (/_muestra, solo desarrollo): todas las piezas con datos reales. */
@Component({
  selector: 'n-muestra',
  imports: [AcordeonComponent, AgregarComponent, BarraCompraComponent, BotonComponent, EstrellaComponent, FavoritoComponent, CompararComponent, EscenaComponent, FiltrosActivosComponent,
    LogoComponent, MigasComponent, PanelFiltrosComponent, PlantaCajaComponent, PrecioComponent, RevelaDirective, SelectorCajaComponent, TarjetaProductoComponent, TonoDirective],
  providers: [ListadoCatalogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './muestra.component.html',
  styles: `
    section { padding: 40px var(--n-margen); border-bottom: 1px solid var(--n-linea); display: grid; gap: 18px; justify-items: start; }
    section > small { color: var(--n-piedra); } .fila { display: flex; flex-wrap: wrap; gap: 18px; align-items: center; } .oscuro { background: var(--n-tinta); color: var(--n-papel); }
    .ancho { justify-self: stretch; } .medio { width: min(460px, 100%); } n-logo { width: 220px; } .doble { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 30px; justify-self: stretch; }
    .prueba { position: absolute; left: var(--n-margen); top: 70px; } .plano { height: 220px; background: #f3a1b0; display: grid; place-items: center; }
  `,
})
export class MuestraComponent {
  protected readonly catalogo = inject(CatalogoService);
  protected readonly caja = inject(CajaService);
  protected readonly avisos = inject(AvisosService);
  protected readonly tamano = signal<TamanoCaja>(12);
  protected readonly n = signal(0);
  protected readonly filtros = signal(false);
  protected readonly barra = signal(false);
  protected readonly p = computed(() => this.catalogo.belleza()[5]);
  protected readonly algunos = computed(() => [...this.catalogo.belleza().slice(0, 6), ...this.catalogo.perfumes().slice(0, 4)]);
  /** /_muestra?escena=caja prueba cualquier secuencia. */
  protected readonly escena = inject(ActivatedRoute).snapshot.queryParamMap.get('escena') ?? '';
}
