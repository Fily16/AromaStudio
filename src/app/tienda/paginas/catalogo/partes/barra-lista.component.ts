import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, inject, Injector, input, output, untracked } from '@angular/core';
import { ListadoCatalogo } from '../../../nucleo/catalogo.service';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { ORDENES, OrdenCatalogo } from '../../../nucleo/filtros';
import { PielComponent } from '../../../ui';

/** Lo que se le puede hacer a una lista: Tu piel (solo belleza), Filtros y Ordenar. Usa el `ListadoCatalogo` de la página. */
@Component({
  selector: 'n-barra-lista',
  imports: [PielComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="n-filtro" [class.puesto]="lista.activos()" (click)="filtros.emit()" aria-haspopup="dialog">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5h7M12 5h2M2 11h2M7 11h7M10.500 3v4M5.500 9v4" /></svg>{{ t()['filtros'] || 'Filtros' }}@if (lista.activos(); as n) { ({{ n }}) }
    </button>
    @if (conPiel()) { <n-piel /> }
    <button type="button" class="n-filtro barato" [attr.aria-pressed]="orden() === 'precio-asc'" (click)="lista.cambiar({ orden: orden() === 'precio-asc' ? 'relevancia' : 'precio-asc' })">Menor precio</button>
    <label class="n-filtro" [class.puesto]="orden() !== 'relevancia'">
      @if (orden() === 'relevancia') { <span aria-hidden="true">{{ t()['ordenar'] || 'Ordenar por precio' }}</span> }
      @else { <span aria-hidden="true">{{ actual() }}</span> }
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 13V3M2.500 5.500 5 3l2.500 2.500M11 3v10M8.500 10.500 11 13l2.500-2.500" /></svg>
      <select [value]="orden()" (change)="ordenar($event)" aria-label="Ordenar por precio u otro orden">
        @for (o of opciones; track o.valor) { <option [value]="o.valor" [selected]="orden() === o.valor">{{ o.texto }}</option> }
      </select>
    </label>
  `,
  styles: `
    :host { position: relative; display: flex; gap: 8px; padding: 12px var(--n-margen) 14px; }
    label { position: relative; min-width: 0; } label span { overflow: hidden; text-overflow: ellipsis; }
    select { position: absolute; inset: -1px; width: calc(100% + 2px); height: calc(100% + 2px); opacity: 0; font-size: 16px; cursor: pointer; }
    label:has(select:focus-visible) { outline: 2px solid var(--n-tinta); outline-offset: 2px; }
    /* En celular, «Menor precio» de un toque; los demás órdenes están dentro de Filtros. */
    @media (max-width: 719px) { :host { padding-block: 8px 10px; } label { display: none; } .n-filtro, .puesto { padding-inline: 11px; } }
    @media (max-width: 379px) { :host { gap: 6px; } .n-filtro { padding-inline: 9px; gap: 6px; } }
    @media (min-width: 720px) { .barato { display: none; } :host { padding-block: 20px 24px; } label { margin-left: auto; } }
  `,
})
export class BarraListaComponent {
  readonly conPiel = input(true);
  readonly filtros = output<void>();
  protected readonly lista = inject(ListadoCatalogo);
  private contenido = inject(ContenidoService);
  protected readonly t = computed(() => this.contenido.seccion('catalogo', 'cabecera').textos);
  protected readonly orden = computed(() => this.lista.filtros().orden);
  protected readonly opciones = ORDENES;
  protected readonly actual = computed(() => this.opciones.find((o) => o.valor === this.orden())?.texto ?? '');

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, injector = inject(Injector);
    let primera = true;
    effect(() => {
      this.lista.filtros();
      if (primera) { primera = false; return; }
      untracked(() => afterNextRender(() => alPrimero(el), { injector }));
    });
  }
  protected ordenar(ev: Event) { this.lista.cambiar({ orden: (ev.target as HTMLSelectElement).value as OrdenCatalogo }); }
}

/** Si ya bajó por la lista, ordenar o filtrar lo devuelve al primer resultado (la barra queda arriba), nunca más arriba. */
function alPrimero(barra: HTMLElement): void {
  const antes = barra.previousElementSibling as HTMLElement | null;
  if (!antes || typeof scrollTo !== 'function') return;
  const arriba = antes.getBoundingClientRect().bottom + scrollY - (parseFloat(getComputedStyle(barra).top) || 0);
  if (scrollY > arriba + 40) scrollTo({ top: arriba, behavior: 'instant' });
}
