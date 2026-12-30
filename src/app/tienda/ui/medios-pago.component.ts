import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CondicionesService, QueSePaga } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { montosEnteros } from '../nucleo/texto';
import { EnvioService } from '../nucleo/envio.service';

/**
 * Bajo «Continuar»: cuándo y con qué se paga, en una frase entera. Los nombres sueltos hicieron creer que se paga ahí mismo.
 * (tienda.json → textos.pagas_*; con perfumes por encargo y belleza juntos, pago_mixto*)
 */
@Component({
  selector: 'n-medios-pago',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ frase() }}`,
  styles: `:host { display: block; font-size: var(--n-t-chico); line-height: 1.4; font-weight: 600; text-wrap: pretty; }`,
})
export class MediosPagoComponent {
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  private condiciones = inject(CondicionesService);
  readonly pago = input<QueSePaga>('stock');
  protected readonly frase = computed(() => {
    const d = this.envio.destino(), que = this.pago();
    if (que === 'encargo') return this.contenido.t('pagas_encargo');
    if (que === 'stock' && this.condiciones.conAdelanto()) return `${montosEnteros(this.condiciones.frase(this.condiciones.base(null)))} ${this.contenido.t('adelanto_medios')}`;
    if (d && !this.envio.alRecibir(d)) return this.contenido.t('pagas_antes');
    return this.contenido.t(que === 'mixto' ? (d ? 'pago_mixto' : 'pago_mixto_general') : d ? 'pagas_lima' : 'pagas_general');
  });
}
