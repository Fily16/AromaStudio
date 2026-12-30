import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, booleanAttribute, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BolsaService } from '../../../nucleo/bolsa.service';
import { ContenidoService } from '../../../nucleo/contenido.service';
import { calcularBolsa, Renglon } from '../../../nucleo/cuenta-bolsa';
import { EnvioService } from '../../../nucleo/envio.service';
import { RutinaVista, RutinasService, conRetinoide } from '../../../nucleo/rutinas';
import { plural, soles } from '../../../nucleo/texto';
import { AvisosService, BotonComponent, ImagenComponent } from '../../../ui';

/**
 * Una rutina armada: sus 2 o 3 productos con foto, para qué y precio, el total real y un solo botón. Se puede quitar uno.
 * No tiene descuento: el total es la suma. Textos: contenido/rutinas.json.
 *   <n-rutina [rutina]="r" />                con su nombre como título (h3; `nivel` = 2 en su página)
 *   <n-rutina [rutina]="r" [titulo]="…" />   con otro título
 */
@Component({
  selector: 'n-rutina',
  imports: [BotonComponent, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let r = rutina();
    @if (chica() && !abierta()) {
      <div class="chica">
        <div class="fotos" [class.tres]="r.piezas.length > 2" aria-hidden="true">@for (x of r.piezas; track x.v.clave) { <n-imagen [imagen]="x.v.foto ?? x.v.imagen" alt="" encaje="cubrir" tamanos="64px" /> }</div>
        <div class="que"><h3>{{ titulo() || r.nombre }}</h3><p>{{ piezas() }}</p></div>
        <p class="cuanto"><strong class="n-cifra">{{ total() }}</strong> <span>{{ envio() }}</span></p>
        @if (retinoide()) { <p class="n-nota">{{ t('embarazo') }}</p> }
        <div class="hacer">
          @if (faltan().length) { <button nBoton chico type="button" (click)="agregar()">{{ boton() }}</button> }
          @else { <a nBoton="linea" chico routerLink="/cart">{{ t('ver_bolsa') }}</a><span class="ya" role="status">{{ t('en_bolsa') }}</span> }
          <button type="button" class="n-enlace" aria-expanded="false" (click)="abrir()">{{ t('sueltos') }}</button>
        </div>
      </div>
    } @else {
    <div class="cabeza">
      @if (nivel() === 2) { <h2 class="n-t2">{{ titulo() || r.nombre }}</h2> } @else { <h3 class="n-t3" tabindex="-1">{{ titulo() || r.nombre }}</h3> }
      @if (enlace(); as e) { <p>{{ t('suelto') }}</p><a nBoton="linea" [routerLink]="e.ruta" [queryParams]="e.parametros">{{ r.enlace!.texto }}</a> }
      <p>{{ r.texto }}</p>
    </div>
    <div class="cuerpo" [class.dos]="r.piezas.length === 2">
      <ul>
        @for (x of r.piezas; track x.v.clave) {
          <li [class.fuera]="fuera().has(x.v.clave)">
            <a class="foto" [routerLink]="x.v.ruta" tabindex="-1" aria-hidden="true"><n-imagen [imagen]="x.v.foto ?? x.v.imagen" alt="" encaje="cubrir" [prioridad]="prioridad()" tamanos="(max-width: 719px) 88px, (max-width: 999px) 30vw, 320px" /></a>
            <div class="datos">
              <a [routerLink]="x.v.ruta"><b>{{ x.v.tipoProducto }}</b><small>{{ x.v.marca }} {{ x.v.nombreCorto }}</small></a>
              <p>{{ x.uso }}</p>
            </div>
            <strong class="n-cifra">{{ x.v.precio.texto }}</strong>
            <button type="button" class="n-enlace" [disabled]="!fuera().has(x.v.clave) && van().length === 1" (click)="alternar(x.v.clave)">{{ t(fuera().has(x.v.clave) ? 'poner' : 'quitar') }}<span class="n-solo-lector"> {{ x.v.nombreCorto }}</span></button>
          </li>
        }
      </ul>
      <div class="resumen">
        <p class="total" aria-live="polite"><span>{{ van().length === 1 ? t('total_uno') : t('total', { n: van().length }) }}</span><strong class="n-cifra">{{ total() }}</strong></p>
        <p>{{ envio() }} {{ pago() }}</p>
        @if (faltan().length) { <button nBoton ancho type="button" (click)="agregar()">{{ boton() }}</button>
          @if (primero(); as u) { <button type="button" class="n-enlace uno" (click)="agregar([u])">{{ t('empieza', { que: u.tipoProducto.toLowerCase(), precio: u.precio.texto }) }}</button> } }
        @else { <p class="ya" role="status">{{ t('en_bolsa') }}</p><a nBoton="linea" ancho routerLink="/cart">{{ t('ver_bolsa') }}</a> }
        @if (r.nota) { <p class="n-nota">{{ r.nota }}</p> }
        @if (retinoide()) { <p class="n-nota">{{ t('embarazo') }}</p> }
      </div>
    </div>
    }
  `,
  styles: `
    :host { display: block; } h3:focus { outline: none; }
    /* Dentro de una lista: en un vistazo, sin alejar los productos. */
    .chica { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 12px; align-items: center; } .chica > :not(.fotos, .que) { grid-column: 1 / -1; }
    .fotos { display: flex; gap: 4px; } .tres { flex-wrap: wrap; width: 92px; } .fotos.tres n-imagen { width: 44px; height: 50px; } .fotos n-imagen { width: 52px; height: 60px; background: var(--n-foto); border-radius: var(--n-radio); overflow: hidden; }
    .que h3 { font-size: 1rem; font-weight: 600; line-height: 1.3; } .que p { margin-top: 2px; font-size: .875rem; line-height: 1.35; text-wrap: pretty; }
    .cuanto { font-size: .875rem; line-height: 1.4; } .cuanto strong { font-size: 1.375rem; margin-right: 6px; } .chica .n-nota { font-size: var(--n-t-minimo); }
    .hacer { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 20px; } .hacer .ya { font-size: .875rem; font-weight: 600; }
    @media (min-width: 720px) { .chica { grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr) auto; gap: 8px 24px; } .chica > :not(.fotos, .que) { grid-column: auto; } .chica > .n-nota { grid-column: 2 / -1; grid-row: 2; } .fotos n-imagen { width: 64px; height: 76px; } .tres { width: auto; } .fotos.tres n-imagen { width: 60px; height: 72px; } }
    .cabeza p { margin-top: 4px; max-width: 42em; text-wrap: pretty; line-height: 1.45; } .cabeza a { margin: 10px 0 14px; }
    ul { list-style: none; padding: 0; margin-top: 14px; }
    li { display: grid; grid-template-columns: 88px minmax(0, 1fr) auto; grid-template-rows: auto 1fr; gap: 0 14px; padding-block: 12px; border-top: 1px solid var(--n-linea); }
    .foto { grid-row: 1 / 3; aspect-ratio: 4 / 5; background: var(--n-foto); border-radius: var(--n-radio); overflow: hidden; } .foto n-imagen { height: 100%; }
    .datos { grid-column: 2 / 4; } .datos a { display: block; color: inherit; text-decoration: none; } .datos p { margin-top: 5px; font-size: .875rem; line-height: 1.4; text-wrap: pretty; }
    b { display: block; font-weight: 600; line-height: 1.3; } small { display: block; margin-top: 2px; font-size: var(--n-t-minimo); line-height: 1.4; color: var(--n-gris); }
    li strong { align-self: end; font-size: 1.125rem; line-height: 44px; } li .n-enlace { align-self: end; font-size: var(--n-t-chico); min-width: 44px; justify-content: flex-end; }
    .n-enlace:disabled { visibility: hidden; }
    .fuera .foto { opacity: .35; } .fuera strong { text-decoration: line-through; font-weight: 400; color: var(--n-gris); }
    .resumen { padding-top: 14px; border-top: 1px solid var(--n-tinta); display: grid; gap: 8px; } .resumen p { font-size: var(--n-t-chico); line-height: 1.45; text-wrap: pretty; }
    .resumen .total { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; } .total span { font-weight: 600; } .total strong { font-size: 1.75rem; }
    .resumen .n-nota { font-size: var(--n-t-minimo); } .resumen .ya { font-weight: 600; } .resumen button, .resumen a { margin-top: 4px; } .resumen .uno { margin-top: 0; justify-self: start; text-align: left; white-space: normal; }
    @media (hover: hover) { .datos a:hover b { text-decoration: underline; text-underline-offset: .2em; } }
    @media (min-width: 720px) {
      .cuerpo { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px var(--n-hueco); margin-top: 20px; }
      ul { grid-column: span 3; display: grid; grid-template-columns: subgrid; grid-template-rows: auto auto auto; margin: 0; } .dos ul { grid-column: span 2; }
      li { grid-template-columns: minmax(0, 1fr) auto; grid-row: span 3; grid-template-rows: subgrid; padding: 0; border: 0; }
      .foto { grid-row: 1; grid-column: 1 / -1; } .datos { grid-column: 1 / -1; padding-top: 14px; }
      .resumen { grid-column: 1 / -1; align-content: start; } .dos .resumen { grid-column: 3; padding: 0; border: 0; }
    }
    @media (min-width: 1000px) {
      .cuerpo { grid-template-columns: repeat(4, minmax(0, 1fr)); } .cuerpo .resumen { grid-column: 4; padding: 0 0 0 12px; border: 0; gap: 12px; } .dos .resumen { grid-column: 3; }
      .resumen .total { display: grid; gap: 2px; } .total strong { font-size: 2.25rem; } .datos p { font-size: .9375rem; }
    }
  `,
})
export class RutinaComponent {
  readonly rutina = input.required<RutinaVista>();
  readonly titulo = input('');
  /** Resumida: fotos chicas, total y un botón; «Ver qué trae» la abre completa ahí mismo. */
  readonly chica = input(false, { transform: booleanAttribute });
  readonly nivel = input<2 | 3>(3);
  /** En la ficha de uno de ellos: no se ofrece «empezar con uno», ya lo está mirando. */
  readonly enFicha = input(false, { transform: booleanAttribute });
  /** Solo la que se ve al entrar: sus fotos se piden primero. */
  readonly prioridad = input(false);
  private rutinas = inject(RutinasService);
  private contenido = inject(ContenidoService);
  private bolsa = inject(BolsaService);
  private destino = inject(EnvioService);
  private avisos = inject(AvisosService);

  protected readonly abierta = linkedSignal<string, boolean>({ source: () => this.rutina().slug, computation: () => false });
  protected readonly piezas = computed(() => { const l = this.rutina().piezas.map((x, i) => (i ? x.v.tipoProducto.toLowerCase() : x.v.tipoProducto)); return `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`; });
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private injector = inject(Injector);
  protected abrir() { this.abierta.set(true); afterNextRender(() => this.el.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true }), { injector: this.injector }); }

  /** Las que la persona quitó; vuelve a empezar al cambiar de rutina. */
  protected readonly fuera = linkedSignal<string, ReadonlySet<string>>({ source: () => this.rutina().slug, computation: () => new Set<string>() });
  protected readonly van = computed(() => this.rutina().piezas.filter((x) => !this.fuera().has(x.v.clave)).map((x) => x.v));
  protected readonly faltan = computed(() => this.van().filter((v) => !this.bolsa.cantidadDe(v)));
  protected readonly total = computed(() => soles(this.van().reduce((s, v) => s + v.precio.valor!, 0)));
  /** Retinol o retinal: se avisa siempre, sin afirmar más de lo que se sabe. */
  protected readonly retinoide = computed(() => this.rutina().piezas.some((x) => conRetinoide(x.v.belleza!)));
  protected readonly enlace = computed(() => { const e = this.rutina().enlace; return e ? this.contenido.destino(e) : null; });
  /** El envío se cuenta con lo que ya hay en la bolsa, a los precios que regirían. */
  protected readonly envio = computed(() => {
    const lleva = this.bolsa.belleza.renglones(), van = this.faltan();
    const fichas = new Map([...lleva.map((r) => r.producto), ...van.map((v) => v.belleza!)].map((p) => [p.slug, p]));
    const todo = [...lleva.map((r): Renglon => [r.producto.slug, r.cantidad]), ...van.map((v): Renglon => [v.belleza!.slug, 1])];
    return this.rutinas.fraseEnvio(calcularBolsa(todo, (s) => fichas.get(s) ?? null).total);
  });
  protected readonly pago = computed(() => { const d = this.destino.destino(); return this.t(!d ? 'pago' : this.destino.alRecibir(d) ? 'pago_lima' : 'pago_antes'); });
  protected readonly boton = computed(() => {
    const n = this.faltan().length, clave = n === this.van().length ? 'agregar' : 'agregar_resto';
    return n === 1 ? this.t(`${clave}_uno`) : this.t(clave, { n });
  });

  protected t(clave: string, valores?: Record<string, string | number>) { return this.rutinas.t(clave, valores); }
  protected alternar(clave: string) { this.fuera.update((s) => { const n = new Set(s); if (!n.delete(clave)) n.add(clave); return n; }); }
  /** «Empieza con uno»: el de menor precio, mientras no haya nada de la rutina en la bolsa. Nunca el retinal solo. */
  protected readonly primero = computed(() => (!this.enFicha() && this.van().length > 1 && this.faltan().length === this.van().length
    ? this.van().filter((v) => !conRetinoide(v.belleza!)).sort((a, b) => a.precio.valor! - b.precio.valor!)[0] ?? null : null));
  protected agregar(van = this.faltan()) {
    const malo = van.map((v) => this.bolsa.agregar(v)).find((r) => !r.ok);
    this.avisos.mostrar(malo ?? { ok: true, mensaje: `${plural(van.length, 'producto agregado', 'productos agregados')} a tu bolsa.` }, { texto: this.t('ver_bolsa'), ruta: '/cart' });
  }
}
