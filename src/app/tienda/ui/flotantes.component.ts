import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { ContenidoService } from '../nucleo/contenido.service';
import { ComparadorService } from '../nucleo/favoritos.service';
import { openWhatsApp, waLink } from '../../shared/whatsapp.util';
import { BotonComponent } from './boton.component';
import { TRAZO_WHATSAPP } from './iconos';
import { ImagenComponent } from './imagen.component';

/**
 * WhatsApp flotante, solo en celular (en computadora vive en el encabezado). Se esconde al bajar y vuelve
 * al subir un poco, salvo que vaya a caer sobre una tarjeta, un precio o un formulario (o algo con `data-sin-flotante`).
 */
@Component({
  selector: 'n-whatsapp',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="n-oscuro" [href]="href" target="_blank" rel="noopener" (click)="ir($event)" [class.escondido]="!visible()" aria-label="Escribir por WhatsApp">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="trazo" /></svg>
    </a>
  `,
  styles: `
    a { position: fixed; z-index: 55; left: 12px; bottom: calc(12px + var(--n-abajo) + env(safe-area-inset-bottom, 0px)); display: none; place-items: center; width: 48px; height: 48px;
      background: #0f5c39; color: #fff; box-shadow: 0 0 0 2px #fff; transition: bottom var(--n-medio) var(--n-salida), transform var(--n-medio) var(--n-salida), visibility 0s; }
    svg { width: 24px; height: 24px; fill: currentColor; }
    @media (max-width: 980px) { a { display: grid; } }
    .escondido:not(:focus-visible) { transform: translateX(-76px); visibility: hidden; transition: transform var(--n-medio) var(--n-salida), visibility 0s var(--n-medio); }
  `,
})
export class WhatsappComponent {
  protected readonly href = waLink();
  protected readonly trazo = TRAZO_WHATSAPP;
  protected readonly visible = signal(false);
  constructor() {
    const salir = inject(DestroyRef);
    const tapa = () => [[20, 22], [54, 54]].some(([x, y]) => document.elementsFromPoint(x, innerHeight - y)
      .some((e) => e.closest('n-tarjeta, n-precio, form, input, select, dialog, [data-sin-flotante]')));
    // El cierre y el pie ya ofrecen WhatsApp: ahí el flotante sobra y taparía sus enlaces.
    const yaEsta = () => [...document.querySelectorAll('n-inicio-cierre, n-pie')].some((e) => e.getBoundingClientRect().top < innerHeight);
    afterNextRender(() => {
      let antes = scrollY;
      const mirar = () => {
        const y = scrollY;
        if (Math.abs(y - antes) < 24) return;
        this.visible.set(y < antes && y > 160 && !yaEsta() && !tapa());
        antes = y;
      };
      addEventListener('scroll', mirar, { passive: true });
      salir.onDestroy(() => removeEventListener('scroll', mirar));
    });
  }
  protected ir(ev: Event) { ev.preventDefault(); openWhatsApp(undefined, { content_name: 'WhatsApp flotante' }); }
}

/** Avisa a los flotantes cuánto espacio ocupa una barra inferior. */
function ocuparAbajo(el: HTMLElement, visible: () => boolean, variable = '--n-barra-h'): void {
  const poner = (n: number) => document.documentElement.style.setProperty(variable, `${n}px`);
  const medir = () => poner(visible() ? el.getBoundingClientRect().height : 0);
  effect(() => { visible(); queueMicrotask(medir); });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
  ro?.observe(el);
  inject(DestroyRef).onDestroy(() => { ro?.disconnect(); poner(0); });
}

/**
 * Barra de compra pegada abajo en celular. La página decide cuándo se ve (cuando su botón principal sale de pantalla):
 *   <n-barra-compra [visible]="!botonALaVista()"><n-precio [precio]="p" /><button nBoton="tono" estrella>Agregar</button></n-barra-compra>
 */
@Component({
  selector: 'n-barra-compra',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-content />`,
  styles: `
    :host { position: fixed; z-index: 58; left: 0; right: 0; bottom: 0; display: none; align-items: center; justify-content: space-between; gap: 14px;
      background: #fff; border-top: 2px solid var(--n-tinta); padding: 10px var(--n-margen) calc(10px + env(safe-area-inset-bottom, 0px));
      transition: transform var(--n-medio) var(--n-salida), visibility 0s; }
    :host(:not([data-visible])) { transform: translateY(105%); visibility: hidden; transition: transform var(--n-medio) var(--n-salida), visibility 0s var(--n-medio); }
    @media (max-width: 980px) { :host { display: flex; } }
    :host([data-siempre]) { display: flex; }
  `,
  host: { '[attr.data-visible]': 'visible() ? "" : null', '[attr.data-siempre]': 'enPc() ? "" : null', '[attr.inert]': 'visible() ? null : ""' },
})
export class BarraCompraComponent {
  readonly visible = input(true);
  /** También en computadora. */
  readonly enPc = input(false);
  constructor() { ocuparAbajo(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, this.visible); }
}

/**
 * Franja del comparador, de lado a lado al pie de la ventana: no flota sobre precios ni botones y el pie de página
 * guarda su alto. En celular se apila sobre la barra de compra. Va una sola vez, en App.
 */
@Component({
  selector: 'n-bandeja-comparar',
  imports: [BotonComponent, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'region', 'aria-label': 'Comparación', '[class.puesta]': 'puesta()' },
  template: `
    @if (puesta()) {
      <ul>
        @for (v of c.productos(); track v.clave) {
          <li [style.background]="v.tono"><button type="button" (click)="c.quitar(v.clave)" [attr.aria-label]="'Quitar ' + v.nombreCorto + ' de la comparación'"><n-imagen [imagen]="v.imagen" alt="" apoyo="50% 100%" /></button></li>
        }
        @for (h of huecos.slice(c.total()); track h) { <li class="vacio" aria-hidden="true"></li> }
      </ul>
      @if (c.puedeComparar()) { <a nBoton routerLink="/comparar">Comparar {{ c.total() }}</a> } @else { <span class="n-chico">Elige otro para comparar</span> }
    }
  `,
  styles: `
    :host { position: fixed; z-index: 57; left: 0; right: 0; bottom: var(--n-barra-h); display: none; align-items: center; justify-content: space-between; gap: 14px;
      background: #fff; border-top: 2px solid var(--n-tinta); padding: 6px var(--n-margen) calc(6px + env(safe-area-inset-bottom, 0px)); }
    :host(.puesta) { display: flex; animation: sube var(--n-medio) var(--n-salida); }
    @keyframes sube { from { transform: translateY(105%); } }
    ul { display: flex; gap: 2px; list-style: none; padding: 0; } li { width: 48px; height: 48px; } .vacio { box-shadow: inset 0 0 0 1px var(--n-linea); }
    button { width: 100%; height: 100%; border: 0; background: none; padding: 4px 4px 0; cursor: pointer; } n-imagen { height: 100%; }
    a[nBoton] { min-height: 48px; padding-inline: 24px; font-size: 1rem; }
  `,
})
export class BandejaCompararComponent {
  protected readonly c = inject(ComparadorService);
  protected readonly huecos = [0, 1, 2];
  private router = inject(Router);
  private readonly aqui = signal(this.esLista());
  protected readonly puesta = computed(() => this.c.total() > 0 && this.aqui());
  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => { if (e instanceof NavigationEnd) this.aqui.set(this.esLista()); });
    ocuparAbajo(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, this.puesta, '--n-comparar-h');
  }
  private esLista() { return /^\/(catalogo|categoria|marca\/|belleza|producto|ingrediente\/|favoritos|_muestra)/.test(this.router.url); }
}
