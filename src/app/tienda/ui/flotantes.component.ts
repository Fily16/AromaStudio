import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, booleanAttribute, effect, inject, input, signal } from '@angular/core';
import { openWhatsApp, waLink } from '../../shared/whatsapp.util';
import { TRAZO_WHATSAPP } from './iconos';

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
    a { position: fixed; z-index: 55; left: 12px; border-radius: var(--n-radio); bottom: calc(12px + var(--n-abajo) + env(safe-area-inset-bottom, 0px)); display: none; place-items: center; width: 48px; height: 48px;
      background: var(--n-tinta); color: #fff; box-shadow: 0 0 0 1px #fff; transition: bottom var(--n-medio) var(--n-salida), transform var(--n-medio) var(--n-salida), visibility 0s; }
    svg { width: 24px; height: 24px; fill: currentColor; }
    @media (max-width: 999px) { a { display: grid; } }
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
    // El pie ya ofrece WhatsApp: ahí el flotante sobra y taparía sus enlaces.
    const yaEsta = () => [...document.querySelectorAll('n-pie')].some((e) => e.getBoundingClientRect().top < innerHeight);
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
function ocuparAbajo(el: HTMLElement, visible: () => boolean): void {
  const poner = (n: number) => document.documentElement.style.setProperty('--n-barra-h', `${n}px`);
  const medir = () => poner(visible() ? el.getBoundingClientRect().height : 0);
  effect(() => { visible(); queueMicrotask(medir); });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
  ro?.observe(el);
  inject(DestroyRef).onDestroy(() => { ro?.disconnect(); poner(0); });
}

/**
 * Barra de compra pegada abajo en celular. La página decide cuándo se ve (cuando su botón principal sale de pantalla):
 *   <n-barra-compra [visible]="!botonALaVista()"><n-precio [precio]="p" /><n-comprar [producto]="v" grande /></n-barra-compra>
 */
@Component({
  selector: 'n-barra-compra',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-content />`,
  styles: `
    :host { position: fixed; z-index: 58; left: 0; right: 0; bottom: 0; display: none; align-items: center; justify-content: space-between; gap: 14px;
      background: #fff; border-top: 1px solid var(--n-tinta); padding: 10px var(--n-margen) calc(10px + env(safe-area-inset-bottom, 0px));
      transition: transform var(--n-medio) var(--n-salida), visibility 0s; }
    :host(:not([data-visible])) { transform: translateY(105%); visibility: hidden; transition: transform var(--n-medio) var(--n-salida), visibility 0s var(--n-medio); }
    @media (max-width: 999px) { :host { display: flex; } }
    :host([data-siempre]) { display: flex; }
  `,
  host: { '[attr.data-visible]': 'visible() ? "" : null', '[attr.data-siempre]': 'enPc() ? "" : null', '[attr.inert]': 'visible() ? null : ""' },
})
export class BarraCompraComponent {
  readonly visible = input(true);
  /** También en computadora. */
  readonly enPc = input(false, { transform: booleanAttribute });
  constructor() { ocuparAbajo(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, this.visible); }
}
