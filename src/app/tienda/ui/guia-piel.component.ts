import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContenidoService } from '../nucleo/contenido.service';
import { ProductoBelleza } from '../nucleo/modelos';
import { NO_SE, PielService, rangoPiel } from '../nucleo/piel.service';
import { DosPreguntasComponent } from './piel.component';

/**
 * «¿No sabes qué piel tienes?» plegado en la ficha: las 2 preguntas; al responder dice si este producto le sirve y lleva a los
 * que sí. Quien ya eligió su piel no lo ve. Textos: tienda.json → textos.guia_piel y guia_piel_*; preguntas en catalogo/piel.
 */
@Component({
  selector: 'n-guia-piel',
  imports: [DosPreguntasComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (dice(); as x) {
      <p tabindex="-1">{{ x }} <a routerLink="/catalogo">{{ t('guia_piel_ver', { piel: nombre() }) }}</a></p>
    } @else if (!piel.piel() || piel.piel() === noSe) {
      <details><summary>{{ t('guia_piel') }}</summary><n-dos-preguntas (listo)="responder()" />
        <a routerLink="/catalogo" (click)="piel.elegir(noSe)">{{ t('guia_piel_todo') }}</a></details>
    }
  `,
  styles: `
    :host { display: block; font-size: var(--n-t-chico); line-height: 1.45; }
    summary { width: fit-content; padding-block: 12px; } summary, a { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; cursor: pointer; }
    a { display: inline-block; padding-block: 11px; color: inherit; } p { padding-block: 6px; text-wrap: pretty; } p:focus { outline: none; }
  `,
})
export class GuiaPielComponent {
  readonly producto = input.required<ProductoBelleza>();
  protected readonly piel = inject(PielService);
  protected readonly noSe = NO_SE;
  private contenido = inject(ContenidoService);
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private injector = inject(Injector);
  private readonly respondio = signal(false);
  protected readonly nombre = computed(() => this.piel.nombre().toLowerCase());
  protected readonly dice = computed(() => {
    if (!this.respondio() || !this.piel.piel()) return '';
    const r = rangoPiel(this.producto(), this.piel.piel());
    return this.t(r < 2 ? 'guia_piel_si' : r === 4 ? 'guia_piel_aviso' : 'guia_piel_no', { piel: this.nombre() });
  });
  protected t(clave: string, valores: Record<string, string> = {}) { return this.contenido.t(clave, '', valores); }
  protected responder() { this.respondio.set(true); afterNextRender(() => { const p = this.el.querySelector<HTMLElement>('p'); p?.focus({ preventScroll: true }); if (this.contenido.palanca('vuelta3')) p?.scrollIntoView?.({ block: 'center' }); }, { injector: this.injector }); }
}
