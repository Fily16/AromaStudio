import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContenidoService } from '../nucleo/contenido.service';
import { Enlace } from '../nucleo/modelos';
import { WHATSAPP_DISPLAY, trackContact, waLink } from '../../shared/whatsapp.util';
import { LogoComponent } from './estrella.component';

/** Pie de la tienda: la base de la caja, con el logo impreso. Columnas y redes salen de tienda.json. */
@Component({
  selector: 'n-pie',
  imports: [LogoComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = contenido.tienda();
    <footer class="n-oscuro">
      <div class="arriba">
        <div class="hablar">
          <a class="n-t1" [href]="wa()" target="_blank" rel="noopener" (click)="contacto()">{{ telefono }}</a>
          <p class="n-cuerpo">{{ t.contacto.ciudad }}. Escríbenos por WhatsApp para comprar, cambiar un pedido o resolver una duda.</p>
        </div>
        <nav aria-label="Pie de página">
          @for (g of t.pie; track g.titulo) {
            <div>
              <h2>{{ g.titulo }}</h2>
              @for (e of g.enlaces; track e.destino) { @let d = ruta(e); <a [routerLink]="d.ruta" [queryParams]="d.parametros">{{ e.texto }}</a> }
            </div>
          }
          <div>
            <h2>Redes</h2>
            @for (r of redes(); track r.id) { <a [href]="r.url" target="_blank" rel="noopener">{{ r.nombre }}</a> }
          </div>
        </nav>
      </div>
      <n-logo [claro]="true" />
      <div class="final">
        <span>© {{ anio }} {{ t.marca.nombre }}</span>
        @for (s of legales(); track s.id) { <a [routerLink]="['/ayuda']" [fragment]="s.id">{{ s.titulo }}</a> }
        <button type="button" (click)="subir()">Volver arriba</button>
      </div>
    </footer>
  `,
  styles: `
    footer { position: relative; background: var(--n-tinta); color: var(--n-papel); padding: clamp(40px, 4.6vw, 76px) var(--n-margen) calc(22px + var(--n-abajo) + env(safe-area-inset-bottom, 0px)); }
    a { color: inherit; text-decoration: none; }
    .arriba { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 48px var(--n-hueco); }
    .hablar a { display: inline-block; font-variant-numeric: tabular-nums; }
    .hablar a:hover, nav a:hover, .final a:hover { text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: .18em; }
    .hablar p { margin-top: 14px; max-width: 24em; color: #dcd4ca; }
    nav { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 32px var(--n-hueco); }
    nav div { display: flex; flex-direction: column; align-items: flex-start; }
    h2 { font: 450 var(--n-t-chico)/1.2 var(--n-letra); color: #c9bfb3; margin-bottom: 8px; }
    nav a { display: inline-flex; align-items: center; min-height: 40px; font-weight: 560; }
    n-logo { margin: clamp(36px, 4vw, 72px) 0 clamp(16px, 1.6vw, 26px); }
    .final { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 26px; font-size: var(--n-t-chico); color: #dcd4ca; border-top: 1px solid #f6f0ea33; padding-top: 8px; }
    .final > * { display: inline-flex; align-items: center; min-height: 44px; }
    button { margin-left: auto; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; padding: 0; }
    button:hover { text-decoration: underline; text-underline-offset: .18em; }
    @media (max-width: 900px) { .arriba { grid-template-columns: 1fr; } }
    /* En celular los enlaces van en línea: el pie cabe en menos de una pantalla. */
    @media (max-width: 700px) {
      footer { padding-top: 34px; } .arriba { gap: 22px; } .hablar p { margin-top: 8px; font-size: var(--n-t-chico); }
      nav { grid-template-columns: 1fr; gap: 10px; } nav div { flex-flow: row wrap; gap: 0 20px; } h2 { width: 100%; margin: 0; } nav a { min-height: 44px; }
      n-logo { margin: 26px 0 14px; }
    }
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
  protected subir() { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); }
}
