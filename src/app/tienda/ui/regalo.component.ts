import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService } from '../nucleo/envio.service';
import { RegaloService } from '../nucleo/regalo.service';
import { LARGO_TARJETA, soles } from '../nucleo/texto';

/** «Es un regalo: se lo mandamos a otra persona». Lo mismo en la ficha y en «Tus datos». (tienda.json → textos.regalo*) */
@Component({
  selector: 'n-regalo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<label><input type="checkbox" name="regalo" [checked]="r.es()" (change)="r.es.set($any($event.target).checked)"><span>{{ texto() }}</span></label>@if (r.es()) { <p>{{ nota() }}</p>
    @if (r.precio(); as x) {
      <div class="empaque">
        <label><input type="checkbox" name="empaque" [checked]="r.empaque()" (change)="r.empaque.set($any($event.target).checked)"><span>{{ contenido.t('regalo_empaque') }}, <b>{{ dinero(x) }}</b></span></label>
        @if (r.empaque() && !corto()) { <label class="escrita"><span>{{ contenido.t('regalo_tarjeta') }}</span><textarea name="tarjeta" rows="2" [maxLength]="largo" [value]="r.tarjeta()" (input)="r.tarjeta.set($any($event.target).value)"></textarea></label> }
      </div>
    }
  }`,
  styles: `
    :host { display: block; font-size: var(--n-t-chico); line-height: 1.4; }
    label { display: grid; grid-template-columns: 20px minmax(0, 1fr); gap: 12px; align-items: center; min-height: 44px; cursor: pointer; }
    input { width: 20px; height: 20px; margin: 0; accent-color: var(--n-tinta); } p { padding-left: 32px; color: var(--n-gris); font-size: .875rem; }
    .empaque { padding-left: 32px; } .escrita { grid-template-columns: minmax(0, 1fr); gap: 6px; margin-block: 2px 8px; cursor: auto; }
    textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--n-borde); border-radius: var(--n-radio); background: #fff; color: var(--n-tinta); font: 400 1rem/1.4 var(--n-letra); resize: vertical; }
  `,
})
export class RegaloComponent {
  /** En la lista de regalos: sin el texto de la tarjeta, que se escribe después. */
  readonly corto = input(false, { transform: booleanAttribute });
  protected readonly r = inject(RegaloService);
  protected readonly contenido = inject(ContenidoService);
  protected readonly dinero = soles;
  protected readonly largo = LARGO_TARJETA;
  protected readonly texto = computed(() => this.contenido.t('regalo'));
  private envio = inject(EnvioService);
  /** Donde siempre se paga antes no hay nada que aconsejar. */
  protected readonly nota = computed(() => {
    const d = this.envio.destino();
    return [this.contenido.t('regalo_nota'), !d || this.envio.alRecibir(d) ? this.contenido.t('regalo_pago') : this.envio.adelanto() && this.envio.aProvincia() ? this.contenido.t('regalo_adelanto') : ''].filter(Boolean).join(' ');
  });
}
