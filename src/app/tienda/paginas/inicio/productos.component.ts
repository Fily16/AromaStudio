import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { Seccion } from '../../nucleo/modelos';
import { TarjetaProductoComponent } from '../../ui';
import { elegir } from './comun';

/** 4. El estante: ocho productos variados (cuatro en celular). */
@Component({
  selector: 'n-inicio-productos',
  imports: [RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="n-marco cabeza">
      <h2 class="n-t1">{{ s().titulo }}</h2>
    </div>
    <div class="n-estante">
      @for (v of lista(); track v.clave) {
        <n-tarjeta [producto]="v" />
      }
    </div>
    <div class="n-marco fin">
      @for (a of s().acciones; track a.texto) {
        <a
          class="n-enlace"
          [routerLink]="ruta(a.destino).ruta"
          [queryParams]="ruta(a.destino).parametros"
          >{{ a.texto }}: {{ total() }} productos</a
        >
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding-top: var(--n-aire);
    }
    .cabeza {
      margin-bottom: clamp(22px, 2.6vw, 40px);
    }
    h2 {
      max-width: 9.5em;
    }
    .fin {
      padding-top: 14px;
    }
    .fin a {
      font-weight: 560;
    }
    @media (min-width: 981px) {
      .n-estante {
        grid-template-columns: repeat(4, 1fr);
      }
    }
    @media (max-width: 700px) {
      .n-estante > :nth-child(n + 5) {
        display: none;
      }
    }
  `,
})
export class ProductosComponent {
  readonly s = input.required<Seccion>();
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly total = computed(() => this.catalogo.belleza().length);
  protected readonly lista = computed(() => {
    const todos = this.catalogo.belleza();
    if (this.s().productos.length) return elegir(todos, this.s().productos, 8);
    // Variado: rotan las categorías para que el estante no sean ocho protectores seguidos.
    const grupos = this.catalogo
      .categorias()
      .map((c) => todos.filter((v) => v.belleza!.categoria === c.slug));
    const mezcla = [];
    for (let i = 0; i < 6; i++) for (const g of grupos) if (g[i]) mezcla.push(g[i]);
    return mezcla.slice(0, 8);
  });
  protected ruta(destino: string) {
    return this.contenido.destino({ texto: '', destino });
  }
}
