import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { ConsolidadoStateService } from '../../../../services/consolidado-state.service';
import { CatalogoService } from '../../../nucleo/catalogo.service';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { Disponibilidad } from '../../../nucleo/filtros';
import { MINIMO_ENCARGO } from '../../../nucleo/perfumes';
import { plazoCorto } from '../../../ui/consolidado.component';

/** Cabecera del estante de perfumes: cómo se piden HOY (stock, encargo, packs) y cómo ver solo eso. */
@Component({
  selector: 'n-franja-perfumes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="franja n-marco">
      <div class="dice">
        <h2 class="n-t1">{{ titulo() }}</h2>
        @switch (catalogo.estadoPerfumes()) {
          @case ('error') {
            <p class="n-cuerpo" role="alert">{{ t()['perfumes_error'] || 'No pudimos cargar los perfumes. La belleza sí está disponible.' }}</p>
            <button type="button" class="n-enlace" (click)="catalogo.reintentar()">{{ t()['reintentar'] || 'Reintentar' }}</button>
          }
          @case ('listo') {
            <p class="n-cuerpo">{{ estado() }}@if (plazo(); as p) {&ngsp;<b class="reloj" role="timer" aria-live="off">{{ p }}</b> }</p>
          }
          @default { <p class="n-cuerpo" role="status">{{ t()['perfumes_cargando'] || 'Cargando perfumes…' }}</p> }
        }
      </div>
      @if (catalogo.estadoPerfumes() === 'listo' && opciones().length > 1) {
        <div class="entregas" role="group" aria-label="Filtrar perfumes por entrega">
          @for (o of opciones(); track o.valor) {
            <button type="button" [attr.aria-pressed]="disponibilidad() === o.valor" (click)="elegir.emit(disponibilidad() === o.valor ? 'todas' : o.valor)">{{ o.texto }} <small>{{ o.total }}</small></button>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .franja { background: var(--n-papel); padding-block: clamp(30px, 4.4vw, 68px) clamp(22px, 2.4vw, 36px); display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 22px 40px; }
    .dice { max-width: 42em; } p { margin-top: 12px; }
    .reloj { font-weight: 680; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .n-enlace { font: inherit; font-weight: 600; cursor: pointer; }
    .entregas { display: flex; flex-wrap: wrap; gap: 6px; }
    .entregas button { min-height: 44px; padding: 0 14px; border: 1.5px solid var(--n-tinta); background: none; color: inherit; font: 540 1rem/1 var(--n-letra); cursor: pointer; }
    .entregas [aria-pressed='true'] { background: var(--n-tinta); color: var(--n-papel); }
    small { font-size: var(--n-t-minimo); opacity: .8; margin-left: 3px; }
  `,
})
export class FranjaPerfumesComponent {
  readonly titulo = input('Perfumes');
  readonly disponibilidad = input<Disponibilidad>('todas');
  readonly elegir = output<Disponibilidad>();

  protected readonly catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private cs = inject(ConsolidadoStateService);
  protected readonly t = computed(() => this.contenido.seccion('catalogo', 'resultados').textos);

  private readonly enStock = computed(() => this.catalogo.perfumes().filter((v) => v.estado === 'inmediata').length);
  protected readonly estado = computed(() => {
    const n = this.enStock();
    const hoy = n ? `${n === 1 ? 'Hay 1' : `Hay ${n}`} con entrega inmediata, desde una unidad.` : '';
    const aviso = this.cs.announcement();
    if (this.catalogo.encargoAbierto()) {
      return `${hoy} ${n ? 'El resto se encarga' : 'Se piden por encargo'} desde ${MINIMO_ENCARGO} unidades.${aviso === 'closes' ? ' El encargo cierra en' : ''}`.trim();
    }
    if (aviso === 'opens') return `${hoy} Los encargos abren en`.trim();
    return `${hoy} Los encargos están cerrados hasta la próxima apertura.`.trim();
  });
  protected readonly plazo = computed(() => {
    const a = this.cs.announcement();
    const ms = a === 'closes' ? this.cs.remainingMs() : a === 'opens' ? this.cs.remainingToOpenMs() : null;
    return ms ? plazoCorto(ms) : '';
  });
  /** Solo lo que existe hoy: sin stock o sin packs, ese botón no sale. */
  protected readonly opciones = computed(() => {
    const total = this.catalogo.perfumes().length, n = this.enStock(), promos = this.catalogo.promociones().length;
    const out: { valor: Disponibilidad; texto: string; total: number }[] = [];
    if (n) out.push({ valor: 'inmediata', texto: 'Entrega inmediata', total: n });
    if (total - n > 0) out.push({ valor: 'encargo', texto: 'Por encargo', total: total - n });
    if (promos) out.push({ valor: 'promos', texto: 'Promociones', total: promos });
    return out;
  });
}
