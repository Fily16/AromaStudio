import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContenidoService } from '../nucleo/contenido.service';

/** Con qué se paga, a la vista y en un renglón (tienda.json → textos.medios_pago, separados por «·»). Solo nombres: sin logos. */
@Component({
  selector: 'n-medios-pago',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ul aria-label="Medios de pago">@for (m of medios(); track m) { <li>{{ m }}</li> }</ul>`,
  styles: `
    :host { display: block; } ul { list-style: none; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 5px; }
    li { padding: 3px 7px; border: 1px solid var(--n-linea); border-radius: var(--n-radio); font-size: .8125rem; line-height: 1.4; font-weight: 500; white-space: nowrap; }
    @media (max-width: 400px) { ul { gap: 4px; } li { padding-inline: 5px; font-size: .75rem; } }
  `,
})
export class MediosPagoComponent {
  private contenido = inject(ContenidoService);
  protected readonly medios = computed(() => this.contenido.t('medios_pago', 'Yape · Plin · Transferencia · Tarjeta con enlace').split('·').map((x) => x.trim()).filter(Boolean));
}
