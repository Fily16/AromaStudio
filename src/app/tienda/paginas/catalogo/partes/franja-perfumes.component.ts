import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { CatalogoService } from '../../../nucleo/catalogo.service';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { Disponibilidad } from '../../../nucleo/filtros';
import { MINIMO_ENCARGO } from '../../../nucleo/perfumes';
import { AvisoConsolidadoComponent } from '../../../ui';

/** Cómo se piden HOY los perfumes (en Lima, por encargo o en promoción), con el plazo del encargo y cómo ver solo eso. */
@Component({
  selector: 'n-franja-perfumes',
  imports: [AvisoConsolidadoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (catalogo.estadoLista()) {
      @case ('error') {
        <p role="alert">{{ t()['perfumes_error'] || 'No pudimos cargar los perfumes. La belleza sí está disponible.' }} <button type="button" class="n-enlace" (click)="catalogo.reintentar()">{{ t()['reintentar'] || 'Reintentar' }}</button></p>
      }
      @case ('listo') {
        <p>{{ estado() }}</p>
        <n-aviso-consolidado />
        @if (opciones().length > 1) {
          <div class="entregas" role="group" aria-label="Filtrar perfumes por entrega">
            @for (o of opciones(); track o.valor) {
              <button type="button" class="n-filtro" [attr.aria-pressed]="disponibilidad() === o.valor" (click)="elegir.emit(disponibilidad() === o.valor ? 'todas' : o.valor)">{{ o.texto }} <small>{{ o.total }}</small></button>
            }
          </div>
        }
      }
      @default { <p role="status" class="espera">{{ t()['perfumes_cargando'] || 'Cargando perfumes…' }}</p> }
    }
  `,
  styles: `
    :host { display: grid; gap: 12px; padding-inline: var(--n-margen); } p { max-width: 46em; }
    .espera { min-height: 140px; } @media (min-width: 720px) { .espera { min-height: 116px; } } /* lo que ocupa ya cargado: la lista no salta */
    .entregas { display: flex; flex-wrap: wrap; gap: 8px; }
  `,
})
export class FranjaPerfumesComponent {
  readonly disponibilidad = input<Disponibilidad>('todas');
  readonly elegir = output<Disponibilidad>();

  protected readonly catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly t = computed(() => this.contenido.seccion('catalogo', 'resultados').textos);

  private readonly enStock = computed(() => this.catalogo.perfumes().filter((v) => v.estado === 'inmediata').length);
  /** El plazo, si lo hay, lo dice `n-aviso-consolidado`. */
  protected readonly estado = computed(() => {
    const n = this.enStock(), abierto = this.catalogo.encargoAbierto();
    const hoy = n ? 'En stock: no dependen del encargo, desde 1 unidad.' : '';
    const encargo = abierto ? `Por encargo: llegan con el siguiente lote, desde ${MINIMO_ENCARGO} unidades.` : 'Los encargos están cerrados hasta la próxima apertura.';
    return `${hoy} ${encargo}`.trim();
  });
  /** Solo lo que existe hoy: sin stock o sin packs, ese botón no sale. */
  protected readonly opciones = computed(() => {
    const total = this.catalogo.perfumes().length, n = this.enStock(), promos = this.catalogo.promociones().length;
    const out: { valor: Disponibilidad; texto: string; total: number }[] = [];
    if (n) out.push({ valor: 'inmediata', texto: 'En stock', total: n });
    if (total - n > 0) out.push({ valor: 'encargo', texto: this.catalogo.encargoAbierto() ? 'Por encargo' : 'Por encargo, cerrado', total: total - n });
    if (promos) out.push({ valor: 'promos', texto: 'Promociones', total: promos });
    return out;
  });
}
