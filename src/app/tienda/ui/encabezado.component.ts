import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { NavigationStart, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { BolsaService } from '../nucleo/bolsa.service';
import { BuscadorService } from '../nucleo/buscador.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { FavoritosService } from '../nucleo/favoritos.service';
import { Enlace } from '../nucleo/modelos';
import { trackContact, waLink } from '../../shared/whatsapp.util';
import { HojaDirective } from './hoja.directive';
import { LogoComponent } from './estrella.component';

/**
 * Encabezado de la tienda: logo, buscar, bolsa y las categorías siempre a la vista (en celular, en una fila que se desliza).
 * Los enlaces salen de tienda.json: `menu` = categorías; `menuAparte` = Para negocios, Cómo comprar, Mi pedido, Nosotros.
 */
@Component({
  selector: 'n-encabezado',
  imports: [RouterLink, RouterLinkActive, HojaDirective, LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './encabezado.component.html',
  styleUrl: './encabezado.component.css',
  host: { '[class.con-linea]': '!arriba()' },
})
export class EncabezadoComponent {
  private contenido = inject(ContenidoService);
  private buscador = inject(BuscadorService);
  protected readonly bolsa = inject(BolsaService);
  protected readonly favoritos = inject(FavoritosService);

  protected readonly arriba = signal(true);
  protected readonly menu = signal(false);
  protected readonly categorias = computed(() => this.contenido.tienda().menu);
  protected readonly aparte = computed(() => this.contenido.tienda().menuAparte);
  protected readonly redes = computed(() => this.contenido.tienda().redes.filter((r) => r.visible));
  protected readonly wa = waLink();

  constructor() {
    inject(Router).events.pipe(filter((e) => e instanceof NavigationStart), takeUntilDestroyed()).subscribe(() => this.menu.set(false));
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      const mirar = () => this.arriba.set(scrollY < 8);
      mirar();
      addEventListener('scroll', mirar, { passive: true });
      salir.onDestroy(() => removeEventListener('scroll', mirar));
    });
  }

  protected ruta(e: Enlace) { return this.contenido.destino(e); }
  protected buscar() { this.menu.set(false); this.buscador.abrir(); }
  protected contacto() { trackContact({ content_name: 'WhatsApp encabezado' }); }
}
