import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { SHALOM_AGENCIES, ShalomAgency } from '../../../data/shalom-agencies';
import { PedidoStore } from '../../nucleo/pedido.store';
import { buscarAgencias } from '../ayuda/buscar';

const CORTAS = 6;

/** Elegir la agencia: se escribe la ciudad, el distrito, la calle o el departamento. */
@Component({
  selector: 'n-agencia-shalom',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (s.agencia(); as a) {
      <div class="elegida">
        <p><b>{{ a.nombre }}</b>{{ a.direccion }}<small>{{ a.departamento }}</small></p>
        <button type="button" class="n-enlace" data-cambiar (click)="cambiar()">Cambiar<span class="n-solo-lector"> agencia</span></button>
      </div>
    } @else {
      <label class="campo"><span>Agencia Shalom donde lo recoges</span>
        <input type="search" name="agencia" autocomplete="off" required aria-describedby="n-agencias" placeholder="Escribe tu ciudad o distrito" [value]="texto()" (input)="escribir($any($event.target).value)" (keydown.enter)="$event.preventDefault()"></label>
      <p class="nota" id="n-agencias" role="status">{{ cuantas() }}</p>
      @if (visibles().length) {
        <ul class="agencias">
          @for (a of visibles(); track a.departamento + a.nombre) {
            <li><button type="button" (click)="elegir(a)"><b>{{ a.nombre }}</b>{{ a.direccion }}</button></li>
          }
        </ul>
        @if (halladas().length > visibles().length) { <button type="button" class="n-enlace" (click)="todas.set(true)">Ver las {{ halladas().length }}</button> }
      }
    }
  `,
  styleUrl: '../servicio-comun/hoja.css',
  styles: `
    .nota { margin-top: 8px; } .nota:empty { display: none; }
    .agencias { margin-top: 8px; border-bottom: 1px solid var(--n-linea); }
    .agencias button { display: block; width: 100%; min-height: 48px; padding: 10px 0; border: 0; border-top: 1px solid var(--n-linea); background: none; color: inherit; font: inherit; font-size: .875rem; line-height: 1.4; text-align: left; cursor: pointer; }
    .agencias b, .elegida b { display: block; font-weight: 600; font-size: 1rem; }
    .elegida { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 14px; border: 1px solid var(--n-borde); font-size: .875rem; line-height: 1.4; }
    .elegida small { display: block; font-size: inherit; color: var(--n-gris); }
    @media (hover: hover) { .agencias button:hover { background: var(--n-papel); } }
  `,
})
export class AgenciaShalomComponent {
  protected readonly s = inject(PedidoStore);
  private host: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly texto = signal('');
  protected readonly todas = signal(false);
  private readonly buscando = computed(() => /[a-z0-9]{2}/i.test(this.texto()));
  protected readonly halladas = computed(() => {
    const lista = SHALOM_AGENCIES;
    if (!this.buscando()) return [];
    // «Arequipa» es también un departamento: se suman las que solo lo dicen ahí.
    const directas = buscarAgencias(lista, this.texto());
    const conDepartamento = buscarAgencias(lista.map((a) => ({ ...a, direccion: `${a.direccion} ${a.departamento}` })), this.texto());
    const clave = (a: ShalomAgency) => `${a.departamento}|${a.nombre}`, ya = new Set(directas.map(clave));
    const originales = new Map(lista.map((a) => [clave(a), a]));
    return [...directas, ...conDepartamento.filter((a) => !ya.has(clave(a))).map((a) => originales.get(clave(a))!)];
  });
  protected readonly visibles = computed(() => (this.todas() ? this.halladas() : this.halladas().slice(0, CORTAS)));
  protected readonly cuantas = computed(() => {
    const n = this.halladas().length;
    if (n) return n === 1 ? '1 agencia. Tócala para elegirla.' : `${n} agencias. Toca la tuya.`;
    return this.buscando() ? 'No encontramos una agencia con ese nombre. Prueba con la ciudad o el distrito.' : '';
  });

  protected escribir(t: string) { this.texto.set(t); this.todas.set(false); }
  protected elegir(a: ShalomAgency) {
    this.s.elegirDepartamento(a.departamento);
    this.s.agencia.set(a);
    this.enfocar('[data-cambiar]');
  }
  protected cambiar() {
    this.s.elegirDepartamento('');
    this.escribir('');
    this.enfocar('input');
  }
  private enfocar(q: string) { setTimeout(() => this.host.querySelector<HTMLElement>(q)?.focus()); }
}
