import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { soles } from '../../nucleo/texto';

/** Un precio que rueda al cambiar: si baja, cae; si sube, asciende. */
@Component({
  selector: 'n-cifra-viva',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (x of [estado()]; track x.valor) {
      <span class="nueva" [class.baja]="x.previo !== null && x.valor < x.previo" [class.sube]="x.previo !== null && x.valor > x.previo">{{ texto() }}</span>
      @if (x.previo !== null && x.previo !== x.valor) {
        <span class="vieja" aria-hidden="true" [class.baja]="x.valor < x.previo">{{ previo() }}</span>
      }
    }
  `,
  styles: `
    :host { position: relative; display: inline-grid; overflow: hidden; padding-block: .08em .04em; }
    span { grid-area: 1 / 1; white-space: nowrap; }
    .nueva.baja { animation: cae 460ms var(--n-pliegue); }
    .nueva.sube { animation: sube 460ms var(--n-pliegue); }
    .vieja { opacity: 0; animation: seva-sube 460ms var(--n-pliegue); }
    .vieja.baja { animation-name: seva-baja; }
    @keyframes cae { from { transform: translateY(-105%); } }
    @keyframes sube { from { transform: translateY(105%); } }
    @keyframes seva-baja { from { transform: none; opacity: 1; } to { transform: translateY(105%); opacity: 1; } }
    @keyframes seva-sube { from { transform: none; opacity: 1; } to { transform: translateY(-105%); opacity: 1; } }
  `,
})
export class CifraVivaComponent {
  readonly valor = input.required<number>();
  protected readonly estado = linkedSignal<number, { valor: number; previo: number | null }>({
    source: this.valor,
    computation: (valor, antes) => ({ valor, previo: antes ? antes.value.valor : null }),
  });
  protected readonly texto = computed(() => soles(this.estado().valor));
  protected readonly previo = computed(() => soles(this.estado().previo ?? 0));
}
