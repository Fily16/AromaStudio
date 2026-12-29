import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { NavigationStart, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { BolsaService } from '../nucleo/bolsa.service';
import { BuscadorService } from '../nucleo/buscador.service';
import { CajaService } from '../nucleo/caja.service';
import { CatalogoService } from '../nucleo/catalogo.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { FavoritosService } from '../nucleo/favoritos.service';
import { Enlace, ImagenEditable } from '../nucleo/modelos';
import { trackContact, waLink } from '../../shared/whatsapp.util';
import { EncabezadoService } from './encabezado.service';
import { EstrellaComponent, LogoComponent } from './estrella.component';
import { TRAZO_WHATSAPP } from './iconos';
import { HojaDirective } from './hoja.directive';
import { ImagenComponent } from './imagen.component';
import { PlantaCajaComponent } from './planta-caja.component';
import { tintaSobre } from './tono';

type Panel = 'comprar' | 'aprender';
interface Muestra { clave: string; tono: string; imagen: ImagenEditable; nombre: string }

/**
 * Encabezado de la tienda: menú grande con producto en computadora, menú a pantalla completa en celular,
 * buscador, guardados y la caja (que se va llenando a la vista). Los textos del menú salen de tienda.json → menu.
 */
@Component({
  selector: 'n-encabezado',
  imports: [RouterLink, RouterLinkActive, EstrellaComponent, HojaDirective, ImagenComponent, LogoComponent, PlantaCajaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './encabezado.component.html',
  styleUrl: './encabezado.component.css',
  host: {
    '[style.--fondo]': 'fondo()', '[style.--letra]': 'letra()', '[class.con-linea]': '(!arriba() && !tema().sostener) || !!panel()',
    '(keydown.escape)': 'cerrarPanel(true)', '(mouseleave)': 'programarCierre()', '(mouseenter)': 'cancelarCierre()',
  },
})
export class EncabezadoComponent {
  protected readonly contenido = inject(ContenidoService);
  protected readonly catalogo = inject(CatalogoService);
  protected readonly bolsa = inject(BolsaService);
  protected readonly caja = inject(CajaService);
  protected readonly favoritos = inject(FavoritosService);
  protected readonly buscador = inject(BuscadorService);
  protected readonly tema = inject(EncabezadoService).tema;
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly arriba = signal(true);
  protected readonly panel = signal<Panel | null>(null);
  protected readonly menu = signal(false);
  protected readonly muestraDe = signal('');
  private reloj: ReturnType<typeof setTimeout> | undefined;

  protected readonly logoVisible = computed(() => this.tema().logo || !!this.panel());
  protected readonly fondo = computed(() => ((this.arriba() || this.tema().sostener) && !this.panel() && this.tema().tono) || '#ffffff');
  protected readonly letra = computed(() => tintaSobre(this.fondo()));
  protected readonly wa = waLink();
  protected readonly trazoWa = TRAZO_WHATSAPP;
  protected contacto() { trackContact({ content_name: 'WhatsApp encabezado' }); }

  /** Menú editable; los que abren panel son el catálogo y los ingredientes. */
  protected readonly enlaces = computed(() => this.contenido.tienda().menu.map((e) => ({
    ...e, panel: ({ '/catalogo': 'comprar', '/ingredientes': 'aprender' } as Record<string, Panel>)[e.destino.split('?')[0]] ?? null,
  })));
  protected readonly caminos = computed(() => this.contenido.seccion('inicio', 'caminos').items.filter((i) => i.enlace));
  /** En celular los dos caminos ya van arriba en grande: no se repiten en la lista. */
  protected readonly enlacesMenu = computed(() => { const c = new Set(this.caminos().map((x) => x.enlace!.destino)); return this.enlaces().filter((e) => !c.has(e.destino)); });
  protected readonly aprender = computed(() => this.contenido.tienda().pie.find((g) => g.enlaces.some((e) => e.destino === '/ingredientes'))?.enlaces ?? []);
  protected readonly ayuda = computed(() => this.contenido.tienda().pie.filter((g) => g.enlaces.some((e) => e.destino === '/ayuda')).flatMap((g) => g.enlaces));
  protected readonly categoriasBelleza = computed(() => this.catalogo.categorias().filter((c) => c.slug !== 'perfumes'));
  protected readonly marcasBelleza = computed(() => this.catalogo.marcas().filter((m) => m.belleza > 0));
  protected readonly ingredientes = computed(() => this.catalogo.ingredientes().filter((i) => i.destacado).slice(0, 9));
  protected readonly redes = computed(() => this.contenido.tienda().redes.filter((r) => r.visible));

  /** Producto que acompaña al menú: el primero de lo que se está señalando. */
  protected readonly muestra = computed<Muestra | null>(() => {
    const [grupo, slug] = this.muestraDe().split(':');
    const lista = this.catalogo.belleza();
    const v = (grupo === 'categoria' && lista.find((x) => x.categoria === slug))
      || (grupo === 'paso' && lista.find((x) => x.belleza!.paso === slug))
      || (grupo === 'marca' && lista.find((x) => x.marcaSlug === slug))
      || (grupo === 'ingrediente' && lista.find((x) => x.belleza!.ingredientesSlugs.includes(slug)))
      || lista[this.panel() === 'aprender' ? 5 : 0] || lista[0];
    return v ? { clave: v.clave, tono: v.tono, imagen: v.imagen, nombre: `${v.marca} ${v.nombreCorto}` } : null;
  });

  constructor() {
    const router = inject(Router);
    router.events.pipe(filter((e) => e instanceof NavigationStart), takeUntilDestroyed()).subscribe(() => { this.menu.set(false); this.panel.set(null); });
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      const mirar = () => this.arriba.set(scrollY < 24);
      mirar();
      addEventListener('scroll', mirar, { passive: true });
      salir.onDestroy(() => { removeEventListener('scroll', mirar); clearTimeout(this.reloj); });
    });
  }

  protected ruta(e: Enlace) { return this.contenido.destino(e); }
  protected alternar(p: Panel) { this.cancelarCierre(); this.muestraDe.set(''); this.panel.update((x) => (x === p ? null : p)); }
  /** Con el cursor se abre tras una pausa mínima, para no saltar al cruzar el encabezado. */
  protected asomar(p: Panel | null) {
    this.cancelarCierre();
    this.reloj = setTimeout(() => { if (this.panel() !== p) { this.muestraDe.set(''); this.panel.set(p); } }, p ? 110 : 160);
  }
  protected programarCierre() { if (this.panel()) this.reloj = setTimeout(() => this.panel.set(null), 240); else this.cancelarCierre(); }
  protected cancelarCierre() { clearTimeout(this.reloj); }
  protected cerrarPanel(foco = false) {
    const p = this.panel();
    if (!p) return;
    this.panel.set(null);
    if (foco) this.host.querySelector<HTMLElement>(`[data-panel="${p}"]`)?.focus();
  }
  protected buscar() { this.menu.set(false); this.panel.set(null); this.buscador.abrir(); }
}
