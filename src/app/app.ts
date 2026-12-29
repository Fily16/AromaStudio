import { Component, effect, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { NavigationEnd, NavigationSkipped, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { ConsolidadoStateService } from './services/consolidado-state.service';
import { AvisoPromosComponent } from './tienda/ui/aviso-promos.component';
import { AvisosComponent } from './tienda/ui/avisos.component';
import { BuscadorComponent } from './tienda/ui/buscador.component';
import { AvisoConsolidadoComponent, FranjaComponent } from './tienda/ui/consolidado.component';
import { EncabezadoComponent } from './tienda/ui/encabezado.component';
import { BandejaCompararComponent, WhatsappComponent } from './tienda/ui/flotantes.component';
import { PieComponent } from './tienda/ui/pie.component';
import { ZonaPerfumesService } from './tienda/ui/zona-perfumes.service';

const LETRA_PANEL =
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet, AvisoPromosComponent, FranjaComponent, EncabezadoComponent, PieComponent, BuscadorComponent,
    WhatsappComponent, BandejaCompararComponent, AvisosComponent, AvisoConsolidadoComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  title = 'Nurevia';
  private router = inject(Router);
  private consolidado = inject(ConsolidadoStateService);
  private doc = inject(DOCUMENT);
  protected readonly zona = inject(ZonaPerfumesService);

  /** Encabezado, pie y estilos de la tienda: ocultos en el panel admin. */
  showChrome = signal(true);

  constructor() {
    // En la primera carga el router todavía no resolvió la ruta: se mira la dirección real.
    this.update(this.doc.location?.pathname ?? this.router.url);
    let rutaVieja = '';
    let atras = false;
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationStart) atras = e.navigationTrigger === 'popstate';
      if (e instanceof NavigationSkipped && e.url.includes('#')) this.irAncla(e.url.split('#')[1]); // mismo enlace otra vez
      if (!(e instanceof NavigationEnd)) return;
      this.update(e.urlAfterRedirects);
      const [sinAncla, ancla] = e.urlAfterRedirects.split('#');
      const ruta = sinAncla.split('?')[0];
      const previa = this.doc.getElementById('previa'); // primera pantalla adelantada (herramientas/previas.mjs)
      if (previa && previa.dataset['ruta'] !== ruta) previa.remove();
      // Página nueva de la tienda = arriba. Volver atrás y cambiar filtros conservan la posición.
      if (rutaVieja && ruta !== rutaVieja && !atras && !ancla && this.showChrome()) {
        try { this.doc.defaultView?.scrollTo({ top: 0, behavior: 'instant' }); } catch { /* sin ventana */ }
      }
      if (ancla && !atras && this.showChrome()) this.irAncla(ancla, ruta !== rutaVieja);
      rutaVieja = ruta;
    });

    // La franja de anuncio ocupa altura real: la clase en <html> enciende la var
    // --announce-h que desplaza header sticky, offsets y scroll-padding. Con la
    // franja oculta la var vale 0 y todo queda exactamente como sin franja.
    effect(() => {
      const on = this.showChrome() && this.consolidado.announcement() !== null;
      this.doc.documentElement.classList.toggle('has-announce', on);
    });
  }

  protected irAlContenido() {
    const c = this.doc.getElementById('contenido');
    c?.focus({ preventScroll: true });
    c?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }

  private vueltaAncla = 0;
  /** «/ayuda#envios» baja hasta su sección. La página carga aparte: se espera a que exista y a que deje de moverse. */
  private irAncla(ancla: string, nueva = false) {
    const w = this.doc.defaultView;
    const vuelta = ++this.vueltaAncla;
    const id = decodeURIComponent(ancla);
    let quedan = 40;
    let antes = NaN;
    const mirar = () => {
      if (vuelta !== this.vueltaAncla || !w) return;
      const el = this.doc.getElementById(id);
      const y = el ? Math.round(el.getBoundingClientRect().top + w.scrollY) : NaN;
      if (el && (y === antes || !quedan)) {
        const calma = nueva || w.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView?.({ behavior: calma ? 'instant' : 'smooth', block: 'start' });
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
        el.focus({ preventScroll: true });
        return;
      }
      antes = y;
      if (quedan-- > 0) w.setTimeout(mirar, 80);
    };
    mirar();
  }

  private update(url: string) {
    const tienda = !url.startsWith('/admin');
    this.showChrome.set(tienda);
    this.doc.documentElement.classList.toggle('n-tienda', tienda);
    // El estado del consolidado se carga una sola vez, en cualquier ruta pública:
    // así la franja y el aviso aparecen aunque el cliente entre directo a un perfume.
    if (tienda) this.consolidado.load();
    else this.pedirLetraPanel();
  }

  private pedirLetraPanel() {
    if (this.doc.getElementById('letra-panel')) return;
    const l = this.doc.createElement('link');
    l.id = 'letra-panel';
    l.rel = 'stylesheet';
    l.href = LETRA_PANEL;
    this.doc.head.appendChild(l);
  }
}
