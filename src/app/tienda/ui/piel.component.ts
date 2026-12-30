import { RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { ContenidoService } from '../nucleo/contenido.service';
import { ListadoCatalogo } from '../nucleo/catalogo.service';
import { NO_SE, PielService, frasePiel } from '../nucleo/piel.service';

/** Dos preguntas para saber la piel: si se irrita, sensible; si no, cómo brilla decide. Al responder queda elegida y avisa con `listo`. */
@Component({
  selector: 'n-dos-preguntas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset><legend>{{ t()['dos_1'] }}</legend>
      <button type="button" class="n-filtro" (click)="elegir('sensible')">Sí</button><button type="button" class="n-filtro" [attr.aria-pressed]="noIrrita()" (click)="noIrrita.set(true)">No</button></fieldset>
    @if (noIrrita()) {
      <fieldset><legend>{{ t()['dos_2'] }}</legend>
        @for (o of brillo(); track o.slug) { <button type="button" class="n-filtro" (click)="elegir(o.slug)">{{ o.dice }}</button> }</fieldset>
    }
  `,
  styles: `:host { display: block; } fieldset { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; border: 0; } fieldset + fieldset { margin-top: 14px; } legend { padding: 0 0 8px; font-size: var(--n-t-chico); font-weight: 600; } .n-filtro { white-space: normal; text-align: left; }`,
})
export class DosPreguntasComponent {
  readonly listo = output<void>();
  private piel = inject(PielService);
  private contenido = inject(ContenidoService);
  protected readonly t = computed(() => this.contenido.seccion('catalogo', 'piel').textos);
  protected readonly noIrrita = signal(false);
  protected readonly brillo = computed(() => ['grasa', 'mixta', 'seca', 'normal'].map((slug) => ({ slug, dice: this.t()[`dos_${slug}`] })).filter((o) => o.dice));
  protected elegir(slug: string) { this.piel.elegir(slug); this.piel.guiada.set(true); this.listo.emit(); }
}

/**
 * Filtro «Tu piel»: cerrado hasta que alguien lo abre, nunca pregunta por su cuenta. Lo elegido queda guardado en este
 * navegador y solo ordena la lista. Textos: tienda.json → catalogo/piel.
 *   <n-piel />              botón con su panel (dentro de una barra de filtros)
 *   <n-piel-puesta />       «14 de 19 sirven para piel seca y van primero. Quitar»; sin piel elegida no ocupa espacio
 */
@Component({
  selector: 'n-piel',
  imports: [DosPreguntasComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button #abre type="button" class="n-filtro" [class.puesto]="piel.piel()" [attr.aria-expanded]="abierto()" aria-controls="panel-piel" (click)="abierto.set(!abierto())">
      {{ piel.piel() === noSe ? 'Todo tipo' : piel.nombre() || s().titulo || 'Tu piel' }}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
    </button>
    @if (abierto()) {
      <div class="panel" id="panel-piel" role="group" [attr.aria-label]="s().titulo || 'Tu piel'">
        @if (s().textos['no_se']; as x) { <button type="button" [attr.aria-pressed]="piel.piel() === noSe" (click)="elegir(noSe)"><i aria-hidden="true"></i><span><b>{{ x }}</b>{{ s().textos['no_se_ayuda'] }}</span></button> }
        @for (o of piel.opciones(); track o.slug) {
          <button type="button" [attr.aria-pressed]="piel.piel() === o.slug" (click)="elegir(o.slug)"><i aria-hidden="true"></i><span><b>{{ o.nombre }}</b>{{ o.ayuda }}</span></button>
        }
        @if (s().textos['dos_titulo']; as g) {
          <details><summary>{{ g }}</summary>
            <n-dos-preguntas (listo)="cerrar()" />
            <p>{{ s().textos['dos_nota'] }}</p></details>
        }
        <p>{{ s().texto }}</p>
        @if (s().textos['regalo']; as r) { <a routerLink="/catalogo" [queryParams]="{ piel: 'todo-tipo' }" (click)="abierto.set(false)">{{ r }} <u>{{ s().textos['regalo_ver'] }}</u></a> }
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .panel { position: absolute; z-index: 45; left: var(--n-margen); right: var(--n-margen); top: calc(100% + 4px); max-height: calc(100dvh - 190px); overflow-y: auto; padding: 8px 16px 14px; background: #fff; border: 1px solid var(--n-tinta); border-radius: var(--n-radio); }
    .panel button:not(.n-filtro) { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 52px; padding: 6px 0; border: 0; border-bottom: 1px solid var(--n-linea); background: none; color: inherit; font: 400 var(--n-t-chico)/1.35 var(--n-letra); text-align: left; cursor: pointer; }
    b { display: block; font-weight: 600; font-size: 1rem; } i { flex: none; width: 18px; height: 18px; border: 1px solid var(--n-tinta); border-radius: 50%; } [aria-pressed='true'] i { border-width: 6px; }
    .panel button:hover b { text-decoration: underline; text-underline-offset: .2em; }
    a { display: block; margin-top: 10px; padding-block: 11px; border-top: 1px solid var(--n-linea); color: inherit; font-size: var(--n-t-chico); line-height: 1.4; text-decoration: none; } u { text-decoration-thickness: 1px; text-underline-offset: .25em; }
    summary { padding-block: 12px; font-size: var(--n-t-chico); line-height: 1.4; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; cursor: pointer; } details { border-bottom: 1px solid var(--n-linea); } details[open] { padding-bottom: 14px; } details p { margin-top: 8px; }
    p { margin-top: 12px; font-size: var(--n-t-minimo); line-height: 1.4; color: var(--n-gris); }
    @media (min-width: 720px) { :host { position: relative; } .panel { left: 0; right: auto; width: 340px; } }
  `,
  host: { '(document:click)': 'fuera($event)', '(keydown.escape)': 'cerrar()' },
})
export class PielComponent {
  protected readonly piel = inject(PielService);
  private contenido = inject(ContenidoService);
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private boton = viewChild.required<ElementRef<HTMLElement>>('abre');
  protected readonly s = computed(() => this.contenido.seccion('catalogo', 'piel'));
  protected readonly abierto = signal(false);

  protected readonly noSe = NO_SE;
  protected elegir(slug: string) { this.piel.elegir(slug); this.cerrar(); }
  protected cerrar() { if (this.abierto()) { this.abierto.set(false); this.boton().nativeElement.focus({ preventScroll: true }); } }
  protected fuera(ev: Event) { if (this.abierto() && !this.el.contains(ev.target as Node)) this.abierto.set(false); }
}

/** Con una piel elegida, cuántos de la lista le sirven y qué cambió, con su forma de quitarla. Usa el `ListadoCatalogo` de la página. */
@Component({
  selector: 'n-piel-puesta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (piel.piel()) {
      <p><span role="status">{{ texto() }}</span> <button type="button" class="n-enlace" (click)="piel.quitar()">{{ s().textos['quitar'] || 'Quitar' }}</button></p>
    }
  `,
  styles: `:host { display: block; } p { display: flex; align-items: center; gap: 0 14px; padding-bottom: 10px; font-size: var(--n-t-chico); line-height: 1.4; } .n-enlace { min-width: 44px; justify-content: end; }`,
})
export class PielPuestaComponent {
  protected readonly piel = inject(PielService);
  private contenido = inject(ContenidoService);
  protected readonly s = computed(() => this.contenido.seccion('catalogo', 'piel'));
  private lista = inject(ListadoCatalogo);
  protected readonly texto = computed(() => { const x = this.lista.efectoPiel(); return x ? frasePiel(x, this.piel.nombre().toLowerCase()) : ''; });
}
