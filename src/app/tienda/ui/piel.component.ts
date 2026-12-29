import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { ContenidoService } from '../nucleo/contenido.service';
import { PielService } from '../nucleo/piel.service';

/**
 * Filtro «Tu piel»: cerrado hasta que alguien lo abre, nunca pregunta por su cuenta. Lo elegido queda guardado en este
 * navegador y solo ordena la lista. Textos: tienda.json → catalogo/piel.
 *   <n-piel />              botón con su panel (dentro de una barra de filtros)
 *   <n-piel-puesta />       «Primero lo indicado para piel mixta · Cambiar · Quitar»; sin piel elegida no ocupa espacio
 */
@Component({
  selector: 'n-piel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button #abre type="button" class="n-filtro" [class.puesto]="piel.piel()" [attr.aria-expanded]="abierto()" aria-controls="panel-piel" (click)="abierto.set(!abierto())">
      {{ piel.nombre() || s().titulo || 'Tu piel' }}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
    </button>
    @if (abierto()) {
      <div class="panel" id="panel-piel" role="group" [attr.aria-label]="s().titulo || 'Tu piel'">
        @for (o of piel.opciones(); track o.slug) {
          <button type="button" [attr.aria-pressed]="piel.piel() === o.slug" (click)="elegir(o.slug)"><i aria-hidden="true"></i><span><b>{{ o.nombre }}</b>{{ o.ayuda }}</span></button>
        }
        <p>{{ s().texto }}</p>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .panel { position: absolute; z-index: 45; left: var(--n-margen); right: var(--n-margen); top: calc(100% + 4px); padding: 8px 16px 14px; background: #fff; border: 1px solid var(--n-tinta); border-radius: var(--n-radio); }
    .panel button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 52px; padding: 6px 0; border: 0; border-bottom: 1px solid var(--n-linea); background: none; color: inherit; font: 400 var(--n-t-chico)/1.35 var(--n-letra); text-align: left; cursor: pointer; }
    b { display: block; font-weight: 600; font-size: 1rem; } i { flex: none; width: 18px; height: 18px; border: 1px solid var(--n-tinta); border-radius: 50%; } [aria-pressed='true'] i { border-width: 6px; }
    .panel button:hover b { text-decoration: underline; text-underline-offset: .2em; }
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

  protected elegir(slug: string) { this.piel.elegir(slug); this.cerrar(); }
  protected cerrar() { if (this.abierto()) { this.abierto.set(false); this.boton().nativeElement.focus({ preventScroll: true }); } }
  protected fuera(ev: Event) { if (this.abierto() && !this.el.contains(ev.target as Node)) this.abierto.set(false); }
}

/** La piel elegida, dicha en una línea y con su forma de quitarla. */
@Component({
  selector: 'n-piel-puesta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (piel.piel()) {
      <p><span>{{ texto() }}</span> <button type="button" class="n-enlace" (click)="piel.quitar()">{{ s().textos['quitar'] || 'Quitar' }}</button></p>
    }
  `,
  styles: `:host { display: block; } p { display: flex; align-items: center; gap: 0 14px; padding-bottom: 10px; font-size: var(--n-t-chico); line-height: 1.4; }`,
})
export class PielPuestaComponent {
  protected readonly piel = inject(PielService);
  private contenido = inject(ContenidoService);
  protected readonly s = computed(() => this.contenido.seccion('catalogo', 'piel'));
  protected readonly texto = computed(() => (this.s().textos['puesta'] || 'Primero, lo indicado para {piel}. Después, lo que sirve para todo tipo de piel.').replace('{piel}', this.piel.nombre().toLowerCase()));
}
