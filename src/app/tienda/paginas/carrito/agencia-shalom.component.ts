import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { SHALOM_AGENCIES, ShalomAgency } from '../../../data/shalom-agencies';
import { PedidoStore } from '../../nucleo/pedido.store';
import { agenciaPorCoordinar, cuentaAgencias, estaPorCoordinar, ubicarAgencias } from '../../nucleo/agencias';
import { ContenidoService } from '../../nucleo/contenido.service';
import { BotonComponent } from '../../ui';

const CORTAS = 6;

/** Elegir la agencia: se escribe la ciudad, el distrito, la calle o el departamento. */
@Component({
  selector: 'n-agencia-shalom',
  imports: [BotonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (s.agencia(); as a) {
      <div class="elegida">
        <p><b>{{ a.nombre }}</b>{{ a.direccion }}@if (porCoordinar()) { <small>{{ ts('agencia_nota') }}</small> } @else { <small>{{ a.departamento }}</small> }</p>
        <button type="button" class="n-enlace" data-cambiar (click)="cambiar()">Cambiar<span class="n-solo-lector"> agencia</span></button>
      </div>
    } @else {
      <label class="campo"><span>Agencia Shalom donde lo recoges</span>
        <input type="search" name="agencia" autocomplete="off" required aria-describedby="n-agencias" placeholder="Escribe tu ciudad o distrito" [value]="texto()" (input)="escribir($any($event.target).value)" (keydown.enter)="$event.preventDefault()"></label>
      <p class="nota" id="n-agencias" role="status">{{ cuantas() }}</p>
      @if (visibles().length) {
        <ul class="agencias">
          @for (a of visibles(); track a.departamento + a.nombre) {
            <li><button type="button" (click)="elegir(a)"><b>{{ a.nombre }}</b>{{ varios() ? a.departamento + '. ' : '' }}{{ a.direccion }}</button></li>
          }
        </ul>
        @if (halladas().length > visibles().length) { <button type="button" class="n-enlace ver" (click)="todas.set(true)">Ver las {{ halladas().length }}</button> }
      }
      @if (libre()) {
        <div class="libre">
          <label class="campo"><span>{{ ts('agencia_libre') }}</span>
            <input type="text" name="agencia-libre" autocomplete="off" maxlength="80" [value]="lugar()" (input)="lugar.set($any($event.target).value)" (keydown.enter)="$event.preventDefault(); coordinar()"></label>
          <button nBoton="linea" type="button" data-coordinar [disabled]="lugar().trim().length < 3" (click)="coordinar()">{{ ts('agencia_usar') }}</button>
        </div>
        @if (halladas().length) { <p class="nota">{{ ts('agencia_nota') }}</p> }
      } @else { <button type="button" class="n-enlace" data-no-veo (click)="abrirLibre()">{{ ts('agencia_no_veo') }}</button> }
    }
  `,
  styleUrl: '../servicio-comun/hoja.css',
  styles: `
    :host { display: block; } .nota { margin-top: 8px; } .nota:empty { display: none; }
    .agencias { margin-top: 8px; border-bottom: 1px solid var(--n-linea); }
    .agencias button { display: block; width: 100%; min-height: 48px; padding: 10px 0; border: 0; border-top: 1px solid var(--n-linea); background: none; color: inherit; font: inherit; font-size: .875rem; line-height: 1.4; text-align: left; cursor: pointer; }
    .agencias b, .elegida b { display: block; font-weight: 600; font-size: 1rem; }
    .elegida { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 14px; border: 1px solid var(--n-borde); font-size: .875rem; line-height: 1.4; }
    .elegida small { display: block; font-size: inherit; color: var(--n-gris); }
    .n-enlace { min-height: 44px; } .ver { display: block; }
    .libre { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: end; margin-top: 12px; }
    @media (hover: hover) { .agencias button:hover { background: var(--n-papel); } }
  `,
})
export class AgenciaShalomComponent {
  protected readonly s = inject(PedidoStore);
  private contenido = inject(ContenidoService);
  private host: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly texto = signal('');
  protected readonly todas = signal(false);
  private readonly hallazgo = computed(() => ubicarAgencias(SHALOM_AGENCIES, this.texto()));
  protected readonly halladas = computed(() => this.hallazgo().halladas);
  /** «Miraflores» está en Lima y en Arequipa: se dice cuál es cuál. */
  protected readonly varios = computed(() => this.halladas().some((a) => a.departamento !== this.halladas()[0].departamento));
  protected readonly libre = signal(false);
  protected readonly lugar = signal('');
  protected readonly porCoordinar = computed(() => estaPorCoordinar(this.s.agencia()));
  protected readonly visibles = computed(() => (this.todas() ? this.halladas() : this.halladas().slice(0, CORTAS)));
  protected readonly cuantas = computed(() => {
    return cuentaAgencias(this.hallazgo(), this.texto(), (clave, v) => this.contenido.t(clave, '', v));
  });

  protected escribir(t: string) {
    this.texto.set(t); this.todas.set(false);
    if (t && this.visibles().length && this.contenido.palanca('destinoSimple')) setTimeout(() => this.mostrar());
  }
  /** En celular la lista quedaba debajo de la barra de confirmar: si no se ven al menos dos agencias, el campo sube. */
  private mostrar() {
    const filas = this.host.querySelectorAll('.agencias button'), fila = filas[Math.min(1, filas.length - 1)], alto = globalThis.visualViewport?.height ?? innerHeight;
    if (fila && fila.getBoundingClientRect().bottom > alto - 100) this.host.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }
  protected elegir(a: ShalomAgency) {
    this.s.elegirDepartamento(a.departamento);
    this.s.agencia.set(a);
    this.enfocar('[data-cambiar]');
  }
  protected cambiar() {
    this.s.elegirDepartamento('');
    this.escribir(''); this.libre.set(false);
    this.enfocar('input');
  }
  protected ts(clave: string) { return this.contenido.t(clave); }
  /** Su ciudad no está, o ninguna le queda cerca: escribe dónde vive y el pedido sigue. */
  protected abrirLibre() {
    const h = this.hallazgo();
    this.lugar.set(h.ciudad || this.texto().trim());
    this.libre.set(true);
    this.enfocar('[name=agencia-libre]');
  }
  protected coordinar() {
    if (this.lugar().trim().length < 3) return;
    const a = agenciaPorCoordinar(this.lugar(), ubicarAgencias(SHALOM_AGENCIES, this.lugar()).departamento || this.hallazgo().departamento);
    this.elegir(a);
  }
  private enfocar(q: string) { setTimeout(() => this.host.querySelector<HTMLElement>(q)?.focus()); }
}
