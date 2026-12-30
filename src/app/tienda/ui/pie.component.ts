import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContenidoService } from '../nucleo/contenido.service';
import { Enlace } from '../nucleo/modelos';
import { WHATSAPP_DISPLAY, trackContact, waLink } from '../../shared/whatsapp.util';
import { VendeComponent } from './compromiso.component';
import { LogoComponent } from './estrella.component';
import { IconoComponent } from './icono.component';

/**
 * Pie de la tienda: quién vende, cómo contactar y a dónde ir. Columnas y redes salen de tienda.json.
 * Quién vende sale de legales/empresa; las demás secciones legales aparecen cuando el dueño las complete.
 */
@Component({
  selector: 'n-pie',
  imports: [IconoComponent, LogoComponent, RouterLink, VendeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = contenido.tienda();
    <footer class="n-oscuro">
      <div class="arriba">
        <div class="quien">
          <a routerLink="/" class="logo" aria-label="Nurevia, inicio"><n-logo [claro]="true" /></a>
          <p>{{ t.textos['pie_quien'] || 'Productos de belleza y perfumes.' }} {{ t.contacto.ciudad }}.</p>
          <n-vende />
          <a class="libro" routerLink="/libro-de-reclamaciones"><n-icono nombre="libro" />Libro de Reclamaciones</a>
        </div>
        @for (g of t.pie; track g.titulo) {
          <nav [attr.aria-label]="g.titulo">
            <h2>{{ g.titulo }}</h2>
            <ul>@for (e of g.enlaces; track e.destino) { @let d = ruta(e); <li><a [routerLink]="d.ruta" [queryParams]="d.parametros" [fragment]="d.ancla">{{ e.texto }}</a></li> }</ul>
          </nav>
        }
        <div class="contacto">
          <h2>Contacto</h2>
          <ul>
            <li><a [href]="wa()" target="_blank" rel="noopener" (click)="contacto()">WhatsApp {{ telefono }}</a></li>
            @for (r of redes(); track r.id) { <li><a [href]="r.url" target="_blank" rel="noopener">{{ r.nombre }} {{ '@' + r.usuario.replace('@', '') }}</a></li> }
          </ul>
        </div>
      </div>
      <div class="final">
        <span>© {{ anio }} {{ t.marca.nombre }}</span>
        @for (s of legales(); track s.id) { @if (s.id !== 'empresa') { <a [routerLink]="['/ayuda']" [fragment]="s.id">{{ s.titulo }}</a> } }
      </div>
    </footer>
  `,
  styles: `
    :host { display: block; margin-top: var(--n-aire); }
    footer { background: var(--n-tinta); color: #fff; padding: clamp(36px, 4.4vw, 64px) var(--n-margen) calc(12px + var(--n-abajo) + env(safe-area-inset-bottom, 0px)); font-size: var(--n-t-chico); }
    a { color: inherit; text-decoration: none; }
    .arriba { display: grid; grid-template-columns: 1fr 1fr; gap: 28px var(--n-hueco); }
    .quien { grid-column: 1 / -1; color: #dcd9cf; } .quien p { max-width: 24em; } .quien n-vende { max-width: 24em; margin-top: 8px; font-size: var(--n-t-minimo); }
    .logo { display: flex; align-items: center; width: 124px; min-height: 44px; margin-bottom: 6px; } .logo n-logo { width: 100%; }
    /* Aviso del Libro de Reclamaciones (DS 011-2011-PCM): a la vista en todas las páginas de la tienda. */
    .libro { --icono: 30px; display: inline-flex; align-items: center; gap: 12px; min-height: 52px; margin-top: 16px; padding: 8px 18px 8px 14px; border: 1px solid #ffffff80; border-radius: var(--n-radio); color: #fff; font-size: var(--n-t-chico); font-weight: 600; } .libro:hover { border-color: #fff; text-decoration: underline; text-underline-offset: .25em; }
    h2 { font-size: var(--n-t-chico); font-weight: 600; margin-bottom: 4px; } ul { list-style: none; padding: 0; }
    li a { display: inline-flex; align-items: center; min-height: 44px; color: #dcd9cf; } li a:hover, .final a:hover { color: #fff; text-decoration: underline; text-underline-offset: .25em; }
    .final { display: flex; flex-wrap: wrap; align-items: center; gap: 0 24px; margin-top: clamp(24px, 3vw, 48px); padding-top: 8px; border-top: 1px solid #ffffff2e; font-size: var(--n-t-minimo); color: #dcd9cf; }
    .final > * { display: inline-flex; align-items: center; min-height: 44px; }
    @media (min-width: 1000px) {
      .arriba { grid-template-columns: 1.500fr 1fr 1fr 1fr 1.300fr; } .quien { grid-column: auto; } li a { min-height: 36px; }
      h2 { margin-bottom: 8px; }
    }
    /* Celular: la lista larga de productos a la izquierda y las cortas a la derecha, para no dejar huecos. */
    @media (max-width: 999px) { nav:nth-of-type(1) { grid-row: 2 / span 3; } }
  `,
})
export class PieComponent {
  protected readonly contenido = inject(ContenidoService);
  protected readonly telefono = WHATSAPP_DISPLAY;
  protected readonly anio = new Date().getFullYear();
  protected readonly wa = computed(() => waLink(this.contenido.tienda().contacto.mensajeWhatsApp));
  protected readonly redes = computed(() => this.contenido.tienda().redes.filter((r) => r.visible));
  /** Solo aparecen cuando el dueño complete el texto y las haga visibles. */
  protected readonly legales = computed(() => this.contenido.secciones('legales'));
  protected ruta(e: Enlace) { return this.contenido.destino(e); }
  protected contacto() { trackContact({ content_name: 'WhatsApp pie' }); }
}
