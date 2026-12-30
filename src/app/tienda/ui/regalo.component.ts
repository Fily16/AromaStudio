import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService } from '../nucleo/envio.service';
import { RegaloService } from '../nucleo/regalo.service';

/** «Es un regalo: se lo mandamos a otra persona». Lo mismo en la ficha y en «Tus datos». (tienda.json → textos.regalo*) */
@Component({
  selector: 'n-regalo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<label><input type="checkbox" name="regalo" [checked]="r.es()" (change)="r.es.set($any($event.target).checked)"><span>{{ texto() }}</span></label>@if (r.es()) { <p>{{ nota() }}</p> }`,
  styles: `
    :host { display: block; font-size: var(--n-t-chico); line-height: 1.4; }
    label { display: grid; grid-template-columns: 20px minmax(0, 1fr); gap: 12px; align-items: center; min-height: 44px; cursor: pointer; }
    input { width: 20px; height: 20px; margin: 0; accent-color: var(--n-tinta); } p { padding-left: 32px; color: var(--n-gris); font-size: .875rem; }
  `,
})
export class RegaloComponent {
  protected readonly r = inject(RegaloService);
  private contenido = inject(ContenidoService);
  protected readonly texto = computed(() => this.contenido.t('regalo'));
  private envio = inject(EnvioService);
  /** Donde siempre se paga antes no hay nada que aconsejar. */
  protected readonly nota = computed(() => {
    const d = this.envio.destino();
    return [this.contenido.t('regalo_nota'), !d || this.envio.alRecibir(d) ? this.contenido.t('regalo_pago') : ''].filter(Boolean).join(' ');
  });
}
