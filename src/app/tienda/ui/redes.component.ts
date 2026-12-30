import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { WHATSAPP_DISPLAY, trackContact, waLink } from '../../shared/whatsapp.util';
import { ContenidoService } from '../nucleo/contenido.service';

/** Dónde encontrar a la tienda de verdad: su WhatsApp y las redes visibles de tienda.json, en una fila de enlaces. */
@Component({
  selector: 'n-redes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      <li><a [href]="wa" target="_blank" rel="noopener" (click)="contacto()">WhatsApp {{ numero }}</a></li>
      @for (r of redes(); track r.id) { <li><a [href]="r.url" target="_blank" rel="noopener">{{ r.nombre }} {{ '@' + r.usuario.replace('@', '') }}</a></li> }
    </ul>
  `,
  styles: `
    :host { display: block; } ul { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 0 18px; }
    a { display: inline-flex; align-items: center; min-height: 44px; color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; }
  `,
})
export class RedesComponent {
  private contenido = inject(ContenidoService);
  protected readonly wa = waLink();
  protected readonly numero = WHATSAPP_DISPLAY;
  protected readonly redes = computed(() => this.contenido.tienda().redes.filter((r) => r.visible));
  protected contacto() { trackContact({ content_name: 'Redes' }); }
}
