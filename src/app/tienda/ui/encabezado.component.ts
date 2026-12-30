import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BolsaService } from '../nucleo/bolsa.service';
import { BuscadorService } from '../nucleo/buscador.service';
import { CondicionesService } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService, PROVINCIA } from '../nucleo/envio.service';
import { FavoritosService } from '../nucleo/favoritos.service';
import { Enlace } from '../nucleo/modelos';
import { montosEnteros, plural, soles } from '../nucleo/texto';
import { WHATSAPP_DISPLAY, trackContact, waLink } from '../../shared/whatsapp.util';
import { HojaDirective } from './hoja.directive';
import { LogoComponent } from './estrella.component';

/**
 * Encabezado de la tienda. Computadora: franja con ayuda y una sola línea con logo, categorías, buscador, «Para negocios»
 * y bolsa. Celular: menú, logo, lupa y bolsa; debajo, las categorías en una fila que se desliza.
 * Los enlaces salen de tienda.json: `menu` = categorías; `menuAparte` = Para negocios (primero) y ayuda.
 */
@Component({
  selector: 'n-encabezado',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive, HojaDirective, LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './encabezado.component.html',
  styleUrl: './encabezado.component.css',
})
export class EncabezadoComponent {
  private contenido = inject(ContenidoService);
  private buscador = inject(BuscadorService);
  private envio = inject(EnvioService);
  private condiciones = inject(CondicionesService);
  protected readonly bolsa = inject(BolsaService);
  protected readonly favoritos = inject(FavoritosService);

  protected readonly menu = signal(false);
  protected readonly categorias = computed(() => this.contenido.tienda().menu);
  protected readonly aparte = computed(() => this.contenido.tienda().menuAparte);
  protected readonly wa = waLink();
  protected readonly telefono = WHATSAPP_DISPLAY;

  private readonly url = signal('/');
  /** En perfumes no hay envío gratis, y por encargo no se paga al recibir. */
  private readonly enPerfumes = computed(() => /^\/(producto|promocion|categoria\/perfumes)(\/|\?|$)/.test(this.url()));
  /** Cambia con el destino: a cada quien, lo que vale para él. */
  private readonly cual = computed(() => {
    const d = this.envio.destino(), lima = this.envio.alRecibir(d);
    return d === PROVINCIA ? 'franja_provincia' : d && !lima ? 'franja_lejos' : this.enPerfumes() ? (d ? 'franja_perfumes_lima' : 'franja_perfumes') : d ? 'franja_lima' : 'franja';
  });
  protected readonly franja = computed(() => this.adelanto() || this.fecha() || montosEnteros(this.contenido.t(this.cual(), '', { monto: soles(this.envio.costo()?.gratisDesde ?? 0), dias: this.envio.dias(PROVINCIA) })));
  /** A provincia, con el interruptor `fechaLlegada`: «Si pagas hoy, llega del…». */
  private readonly fecha = computed(() => { const x = this.cual() === 'franja_provincia' && !this.enPerfumes() && this.condiciones.sinEncargo() ? this.envio.fechasCortas(PROVINCIA) : ''; return x && this.contenido.t('franja_fecha', '', { fechas: x }); });
  /** Solo a quien eligió provincia: los dos montos de su bolsa o, sin nada todavía, el primero. */
  private readonly adelanto = computed(() => {
    const c = this.condiciones;
    if (!c.conAdelanto()) return '';
    const p = c.partes(c.base(null) ?? 0);
    return montosEnteros(this.contenido.t(this.enPerfumes() ? 'franja_adelanto_perfumes' : 'franja_adelanto', '', { envio: p.envio, resto: c.base(null) && !this.enPerfumes() ? p.resto : 'el resto' }));
  });
  /** Computadora: lo que en celular no cabe en un renglón. */
  protected readonly franjaMas = computed(() => this.contenido.t(`${this.cual()}_mas`));
  /** En celular, Inicio ya trae las categorías con foto, y la ficha y la bolsa van directo a lo suyo. */
  protected readonly conCategorias = computed(() => !/^\/($|[?#]|belleza\/|producto\/|promocion\/|cart)/.test(this.url()));

  protected readonly visto = signal(false);
  /** Volvió con productos guardados: se lo dice una vez, sin ventana. En la ficha y en la bolsa no hace falta. */
  protected readonly sigue = computed(() => {
    // La bolsa primero; sin bolsa, lo que guardó para pensarlo.
    const guardados = !this.bolsa.sigueAqui(), n = guardados ? (this.bolsa.unidades() ? 0 : this.favoritos.volvio()) : this.bolsa.unidades();
    if (!n || this.visto() || /^\/(cart|favoritos|belleza\/|producto\/|promocion\/)/.test(this.url())) return null;
    return { guardados, dice: this.contenido.t(guardados ? 'guardados_sigue' : 'bolsa_sigue', '', { n: plural(n, 'producto', 'productos') }) };
  });

  constructor() {
    const router = inject(Router);
    const leer = (u: string) => this.url.set(u || '/');
    leer(typeof location === 'undefined' ? router.url : location.pathname);
    router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationStart) this.menu.set(false);
      if (e instanceof NavigationEnd) { leer(e.urlAfterRedirects); if (/^\/(cart|favoritos)/.test(e.urlAfterRedirects)) this.visto.set(true); }
    });
  }

  protected ruta(e: Enlace) { return this.contenido.destino(e); }
  protected buscar() { this.menu.set(false); this.buscador.abrir(); }
  protected contacto() { trackContact({ content_name: 'WhatsApp encabezado' }); }
}
