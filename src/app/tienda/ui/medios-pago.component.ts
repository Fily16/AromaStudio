import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { QueSePaga } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService } from '../nucleo/envio.service';

/** Con qué se paga, a la vista y en un renglón (tienda.json → textos.medios_pago, separados por «·»). Solo nombres: sin logos.
 * Donde se paga al recibir, la tarjeta dice que es solo pagando antes (textos.medios_pago_recibir). */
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
  private envio = inject(EnvioService);
  readonly pago = input<QueSePaga>('stock');
  private readonly alRecibir = computed(() => { const d = this.envio.destino(); return this.pago() !== 'encargo' && (!d || this.envio.alRecibir(d)); });
  protected readonly medios = computed(() => this.contenido.t(this.alRecibir() ? 'medios_pago_recibir' : 'medios_pago').split('·').map((x) => x.trim()).filter(Boolean));
}
