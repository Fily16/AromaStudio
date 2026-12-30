import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService, ListadoCatalogo } from '../../../nucleo/catalogo.service';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { EnvioService, PROVINCIA } from '../../../nucleo/envio.service';
import { regalable } from '../../../nucleo/filtros';
import { RegaloService } from '../../../nucleo/regalo.service';
import { montosEnteros, plural, rellenar, soles } from '../../../nucleo/texto';
import { DestinoComponent, RegaloComponent, TOPES_REGALO } from '../../../ui';

/** Arriba de la lista en modo regalo: cuánto gastar y a dónde va, para ver el total con envío. Textos: tienda.json → catalogo/piel → regalo_*. */
@Component({
  selector: 'n-regalos',
  imports: [DestinoComponent, RegaloComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>{{ t()['regalo_texto'] }}</p>
    @if (r.precio()) {
      <p class="cuanto" id="n-cuanto">{{ t()['regalo_cuanto'] }}</p>
      <div class="montos" role="group" aria-labelledby="n-cuanto">
        @for (m of totales; track m) { <button type="button" class="n-filtro" [attr.aria-pressed]="r.tope() === m" (click)="hasta(m)">{{ m ? 'Hasta ' + dinero(m) : 'Todos' }}</button> }
      </div>
      @if (!simple()) { <n-destino class="destino" campo /><p id="n-destino-nota" class="n-solo-lector">{{ t()['regalo_envio'] }}</p> }
      <n-regalo corto />
      <p class="hay" role="status">{{ hay() }}</p>
    } @else {
    <div class="montos" role="group" aria-label="Presupuesto">
      @for (m of montos; track m) { <button type="button" class="n-filtro" [attr.aria-pressed]="tope() === m" (click)="l.cambiar({ precioMax: m })">{{ m ? 'Hasta ' + dinero(m) : 'Todos' }}</button> }
    </div>
    @if (!simple()) { <div class="destino"><n-destino campo /><p id="n-destino-nota">{{ t()['regalo_envio'] }}</p></div> }
    <p class="hay" role="status">{{ aviso() }}</p>
    }
    <p class="otros"><a class="n-enlace" routerLink="/categoria/perfumes" [queryParams]="{ disponibilidad: 'inmediata' }">{{ t()['regalo_perfumes'] }}</a> <button type="button" class="n-enlace" (click)="r.tope.set(null); l.limpiar()">{{ t()['regalo_salir'] }}</button></p>
  `,
  styles: `
    :host { display: block; padding-block: 6px 14px; font-size: var(--n-t-chico); line-height: 1.45; }
    .montos { display: flex; flex-wrap: wrap; gap: 8px; margin-block: 12px 14px; } .destino { max-width: 440px; } #n-destino-nota { margin-top: 6px; font-size: .875rem; color: var(--n-gris); }
    n-destino.destino { display: block; } .cuanto { margin-top: 12px; font-weight: 600; } .cuanto + .montos { margin-top: 6px; }
    .hay { margin-top: 10px; font-weight: 600; text-wrap: pretty; } .hay:empty { display: none; } .otros { display: flex; flex-wrap: wrap; gap: 0 20px; margin-top: 4px; }
  `,
})
export class RegalosComponent {
  protected readonly l = inject(ListadoCatalogo);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly r = inject(RegaloService);
  private envio = inject(EnvioService);
  protected readonly simple = computed(() => this.contenido.palanca('destinoSimple'));
  /** Con la palanca `regalo`, el presupuesto es por el total: producto, envío y empaque. */
  protected readonly totales = TOPES_REGALO;
  /** Lo que se suma a cada producto. Sin destino se cuenta el de provincia, y se dice. */
  private readonly suma = computed(() => (this.costo()?.hasta ?? 0) + this.r.monto());
  private readonly costo = computed(() => this.envio.costoDe(this.envio.destino() || PROVINCIA, 1));
  private readonly todos = computed(() => this.catalogo.belleza().filter((v) => v.belleza && regalable(v.belleza) && v.precio.valor !== null).sort((a, b) => a.precio.valor! - b.precio.valor!));
  protected readonly hay = computed(() => {
    const tope = this.r.tope(), n = tope === null ? this.todos().length : this.todos().filter((v) => v.precio.valor! + this.suma() <= tope).length, d = this.envio.destino(), c = this.costo(), menor = this.todos()[0];
    const datos: Record<string, string> = {
      n: plural(n, 'opción', 'opciones'), monto: tope ? soles(tope) : '', mas: this.r.monto() ? ` y ${soles(this.r.monto())} de empaque` : '',
      envio: c ? soles(c.hasta) : '', destino: d === PROVINCIA ? 'provincia' : d, otro: menor?.tipoProducto.toLowerCase() ?? '', precio: menor ? soles(menor.precio.valor! + this.suma()) : '',
    };
    const t = this.t(), cuenta = !c ? '' : d ? t['regalo_contando'] : t['regalo_contando_sin'];
    return montosEnteros(rellenar(`${tope === null ? t['regalo_hay_todos'] : n ? t['regalo_hay'] : t['regalo_no_hay']} ${n ? cuenta : ''}`, datos).trim());
  });
  constructor() {
    // El tope es del total: si cambia el destino o el empaque, cambia hasta qué precio de producto entra.
    effect(() => { const tope = this.r.precio() ? this.r.tope() : null; this.l.base.set(tope ? { precioMax: Math.max(1, tope - this.suma()) } : {}); });
    inject(DestroyRef).onDestroy(() => this.l.base.set({}));
  }
  protected hasta(m: number | null) { this.r.tope.set(m); if (this.tope() !== null) this.l.cambiar({ precioMax: null }); }
  protected readonly montos = [70, 100, null];
  protected readonly dinero = soles;
  protected readonly t = computed(() => this.contenido.seccion('catalogo', 'piel').textos);
  protected readonly tope = computed(() => this.l.filtros().precioMax);
  /** Si con ese monto solo hay una clase de producto, se dice, y desde cuánto hay otra cosa. */
  protected readonly aviso = computed(() => {
    const tope = this.tope();
    if (tope === null) return '';
    const todos = this.catalogo.belleza().filter((v) => v.belleza && regalable(v.belleza) && v.precio.valor !== null).sort((a, b) => a.precio.valor! - b.precio.valor!);
    const caben = todos.filter((v) => v.precio.valor! <= tope), clases = new Set(caben.map((v) => v.categoria)), otra = todos.find((v) => !clases.has(v.categoria));
    if (!otra || clases.size > 1) return '';
    const datos = { monto: soles(tope), que: caben[0]?.categoriaNombre.toLowerCase() ?? '', otro: otra.tipoProducto.toLowerCase(), precio: soles(otra.precio.valor!) };
    return (this.t()[caben.length ? 'regalo_solo' : 'regalo_nada'] ?? '').replace(/\{(\w+)\}/g, (_, k: keyof typeof datos) => datos[k] ?? '');
  });
}
