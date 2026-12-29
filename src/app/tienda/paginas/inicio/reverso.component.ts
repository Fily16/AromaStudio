import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { Seccion } from '../../nucleo/modelos';
import { ImagenComponent, tintaSobre } from '../../ui';

/** 7. El reverso de la caja: la lista de ingredientes impresa en grande. Señalar uno muestra quién lo lleva. */
@Component({
  selector: 'n-inicio-reverso',
  imports: [ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section [style.background]="tono()" [style.color]="letra()" (mouseleave)="cual.set('')">
      <div class="n-marco">
        <h2 class="n-t3">{{ s().titulo }}</h2>
        <p class="lista">
          @for (i of lista(); track i.slug) {
            <a
              [class.tenue]="cual() && cual() !== i.slug"
              [routerLink]="['/ingrediente', i.slug]"
              (mouseenter)="cual.set(i.slug)"
              (focus)="cual.set(i.slug)"
              >{{ i.nombre }}<sup>{{ i.total }}</sup></a
            >{{ $last ? '.' : ', ' }}
          }
        </p>
        <div class="fin">
          <p class="n-cuerpo" aria-live="polite">{{ texto() }}</p>
          @for (a of s().acciones; track a.texto) {
            <a class="n-enlace" [routerLink]="ruta(a.destino).ruta">{{ a.texto }}</a>
          }
        </div>
      </div>
      <div class="quien" aria-hidden="true">
        @for (v of llevan(); track v.clave) {
          <n-imagen [imagen]="v.imagen" alt="" apoyo="50% 100%" />
        }
      </div>
    </section>
  `,
  styles: `
    section {
      position: relative;
      overflow: hidden;
      padding-block: clamp(56px, 8vw, 120px);
      transition:
        background var(--n-medio),
        color var(--n-medio);
    }
    .lista {
      font: 640 clamp(2.05rem, 4.9vw, 5.1rem)/1.04 var(--n-letra);
      font-stretch: var(--n-ancho-titular);
      letter-spacing: -0.03em;
      margin: 22px 0 34px;
      text-wrap: pretty;
    }
    .lista a {
      color: inherit;
      text-decoration: none;
      transition: opacity var(--n-corto);
    }
    .tenue {
      opacity: 0.62;
    }
    .lista a:hover,
    .lista a:focus-visible {
      text-decoration: underline;
      text-decoration-thickness: 0.06em;
      text-underline-offset: 0.12em;
    }
    sup {
      font-size: 0.26em;
      font-weight: 500;
      letter-spacing: 0;
      vertical-align: 1.9em;
      line-height: 0;
      margin-left: 0.2em;
    }
    .fin {
      display: flex;
      align-items: flex-end;
      gap: 12px 36px;
      min-height: 3.4em;
      max-width: 62%;
    }
    .fin a {
      white-space: nowrap;
      color: inherit;
      font-weight: 560;
    }
    .quien {
      position: absolute;
      right: var(--n-margen);
      bottom: 0;
      height: 31%;
      display: flex;
      gap: 14px;
      align-items: flex-end;
      pointer-events: none;
    }
    .quien n-imagen {
      height: 100%;
      width: 8vw;
      animation: asoma var(--n-medio) var(--n-salida);
    }
    @keyframes asoma {
      from {
        transform: translateY(100%);
      }
    }
    @media (max-width: 900px) {
      .quien {
        display: none;
      }
      .fin {
        max-width: none;
        flex-direction: column;
        align-items: flex-start;
      }
      .lista a {
        padding-block: 0.08em;
      }
    }
  `,
})
export class ReversoComponent {
  readonly s = input.required<Seccion>();
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  protected readonly cual = signal('');
  protected readonly lista = computed(() => {
    const t = this.catalogo.ingredientes().filter((i) => i.total > 0);
    return [...t.filter((i) => i.destacado), ...t.filter((i) => !i.destacado)].slice(0, 16);
  });
  private readonly actual = computed(
    () => this.lista().find((i) => i.slug === this.cual()) ?? null,
  );
  protected readonly llevan = computed(() =>
    this.actual()
      ? this.catalogo
          .belleza()
          .filter((v) => v.belleza!.ingredientesSlugs.includes(this.cual()))
          .slice(0, 4)
      : [],
  );
  protected readonly tono = computed(() => this.llevan()[0]?.tono ?? '#f6f0ea');
  protected readonly letra = computed(() => tintaSobre(this.tono()));
  protected readonly texto = computed(() => {
    const a = this.actual();
    return a
      ? a.texto ||
          `${a.total === 1 ? 'Un producto lo lleva' : a.total + ' productos lo llevan'}, según su ficha.`
      : this.s().texto;
  });
  protected ruta(destino: string) {
    return this.contenido.destino({ texto: '', destino });
  }
}
