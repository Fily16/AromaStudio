import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BolsaService } from '../nucleo/bolsa.service';
import { BuscadorService } from '../nucleo/buscador.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { FavoritosService } from '../nucleo/favoritos.service';
import { Enlace } from '../nucleo/modelos';
import { montosEnteros } from '../nucleo/texto';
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
  protected readonly bolsa = inject(BolsaService);
  protected readonly favoritos = inject(FavoritosService);

  protected readonly menu = signal(false);
  protected readonly categorias = computed(() => this.contenido.tienda().menu);
  protected readonly aparte = computed(() => this.contenido.tienda().menuAparte);
  protected readonly wa = waLink();
  protected readonly telefono = WHATSAPP_DISPLAY;

  private readonly url = signal('/');
  /** En perfumes rige otra cosa: ni la rebaja por cantidad ni el encargo valen igual. */
  private readonly enPerfumes = computed(() => /^\/(producto|promocion|categoria\/perfumes)(\/|\?|$)/.test(this.url()));
  protected readonly franja = computed(() => montosEnteros((this.enPerfumes() && this.contenido.t('franja_perfumes')) || this.contenido.t('franja')));
  /** Computadora: a qué se aplica lo de la franja. */
  protected readonly franjaMas = computed(() => (this.enPerfumes() ? '' : this.contenido.t('franja_mas')));
  /** En celular, Inicio ya trae las categorías con foto, y la ficha y la bolsa van directo a lo suyo. */
  protected readonly conCategorias = computed(() => !/^\/($|[?#]|belleza\/|producto\/|promocion\/|cart)/.test(this.url()));

  constructor() {
    const router = inject(Router);
    const leer = (u: string) => this.url.set(u || '/');
    leer(typeof location === 'undefined' ? router.url : location.pathname);
    router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationStart) this.menu.set(false);
      if (e instanceof NavigationEnd) leer(e.urlAfterRedirects);
    });
  }

  protected ruta(e: Enlace) { return this.contenido.destino(e); }
  protected buscar() { this.menu.set(false); this.buscador.abrir(); }
  protected contacto() { trackContact({ content_name: 'WhatsApp encabezado' }); }
}
