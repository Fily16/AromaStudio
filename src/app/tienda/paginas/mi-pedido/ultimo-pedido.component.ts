import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BolsaBellezaService } from '../../nucleo/bolsa-belleza.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { plural, soles } from '../../nucleo/texto';
import { AvisosService, BotonComponent } from '../../ui';
import { RenglonComponent } from '../carrito/renglon.component';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];

/** Último pedido de belleza, guardado en este navegador: repetirlo o preguntar por él. */
@Component({
  selector: 'n-ultimo-pedido',
  imports: [BotonComponent, RenglonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (b.ultimo(); as u) {
      @let t = seccion().textos;
      <section aria-labelledby="t-ultimo">
        <h2 class="n-t2" id="t-ultimo">{{ t['ultimo'] }}</h2>
        <p class="nota">{{ fecha() }}. {{ t['guardado'] }}</p>
        @if (!u.confirmado) { <p class="recuadro">{{ t['sin_confirmar'] }}</p> }
        @if (u.codigo) { <p class="apoyo">{{ t['con_perfumes'].replace('{codigo}', u.codigo) }}</p> }
        <ul class="lineas">
          @for (r of u.renglones; track r.producto.slug) {
            <li nRenglon [producto]="catalogo.bellezaPorSlug(r.producto.slug)" [precioUnidad]="r.precioUnidad" [cantidad]="r.cantidad">{{ plural(r.cantidad, 'unidad', 'unidades') }}</li>
          }
        </ul>
        @if (u.faltan) { <p class="nota sigue">{{ plural(u.faltan, 'producto de ese pedido ya no está a la venta', 'productos de ese pedido ya no están a la venta') }}.</p> }
        @if (u.renglones.length) {
          <p class="total"><span>Total <span class="unidades">{{ plural(u.unidades, 'unidad', 'unidades') }}, {{ minuscula(t['repetir_nota']) }}</span></span><strong>{{ soles(u.total) }}</strong></p>
        }
        <div class="acciones">
          @if (u.renglones.length) { <button nBoton type="button" (click)="repetir()">{{ t['repetir'] }}</button> }
          <a nBoton="linea" [href]="b.enlaceUltimo()" target="_blank" rel="noopener">{{ t['preguntar'] }}</a>
        </div>
      </section>
    }
  `,
  styleUrl: '../servicio-comun/hoja.css',
  styles: `.nota { margin-top: 4px; } .sigue { margin-top: 10px; } .lineas > li { font-size: var(--n-t-chico); } @media (max-width: 559px) { .acciones { display: grid; } }`,
})
export class UltimoPedidoComponent {
  protected readonly b = inject(BolsaBellezaService);
  protected readonly catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  private router = inject(Router);
  protected readonly soles = soles;
  protected readonly plural = plural;
  protected readonly seccion = computed(() => this.contenido.seccion('mi-pedido', 'belleza'));
  /** «29 de diciembre». */
  protected readonly fecha = computed(() => { const f = this.b.ultimo()?.fecha; return f ? `${f.getDate()} de ${MESES[f.getMonth()]}` : ''; });
  protected minuscula(x: string) { return x.replace(/\.$/, '').replace(/^./, (c) => c.toLowerCase()); }
  protected repetir() {
    const r = this.b.repetirUltimo();
    this.avisos.mostrar(r);
    if (r.ok) this.router.navigateByUrl('/cart');
  }
}
