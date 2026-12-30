import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService, ListadoCatalogo } from '../../../nucleo/catalogo.service';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { regalable } from '../../../nucleo/filtros';
import { soles } from '../../../nucleo/texto';
import { DestinoComponent } from '../../../ui';

/** Arriba de la lista en modo regalo: cuánto gastar y a dónde va, para ver el total con envío. Textos: tienda.json → catalogo/piel → regalo_*. */
@Component({
  selector: 'n-regalos',
  imports: [DestinoComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>{{ t()['regalo_texto'] }}</p>
    <div class="montos" role="group" aria-label="Presupuesto">
      @for (m of montos; track m) { <button type="button" class="n-filtro" [attr.aria-pressed]="tope() === m" (click)="l.cambiar({ precioMax: m })">{{ m ? 'Hasta ' + dinero(m) : 'Todos' }}</button> }
    </div>
    <div class="destino"><n-destino campo /><p id="n-destino-nota">{{ t()['regalo_envio'] }}</p></div>
    <p class="hay" role="status">{{ aviso() }}</p>
    <p class="otros"><a class="n-enlace" routerLink="/categoria/perfumes" [queryParams]="{ disponibilidad: 'inmediata' }">{{ t()['regalo_perfumes'] }}</a> <button type="button" class="n-enlace" (click)="l.limpiar()">{{ t()['regalo_salir'] }}</button></p>
  `,
  styles: `
    :host { display: block; padding-block: 6px 14px; font-size: var(--n-t-chico); line-height: 1.45; }
    .montos { display: flex; flex-wrap: wrap; gap: 8px; margin-block: 12px 14px; } .destino { max-width: 440px; } #n-destino-nota { margin-top: 6px; font-size: .875rem; color: var(--n-gris); }
    .hay { margin-top: 10px; font-weight: 600; text-wrap: pretty; } .hay:empty { display: none; } .otros { display: flex; flex-wrap: wrap; gap: 0 20px; margin-top: 4px; }
  `,
})
export class RegalosComponent {
  protected readonly l = inject(ListadoCatalogo);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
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
