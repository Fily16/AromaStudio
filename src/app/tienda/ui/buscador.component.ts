import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { BuscadorService } from '../nucleo/buscador.service';
import { CatalogoService } from '../nucleo/catalogo.service';
import { CondicionesService } from '../nucleo/condiciones.service';
import { loQueFalta } from '../nucleo/consulta';
import { ContenidoService } from '../nucleo/contenido.service';
import { trackContact } from '../../shared/whatsapp.util';
import { HojaDirective } from './hoja.directive';
import { ImagenComponent } from './imagen.component';

/** Buscador: se abre desde el encabezado o con la tecla «/». */
@Component({
  selector: 'n-buscador',
  imports: [HojaDirective, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog class="hoja" [nHoja]="b.abierto()" (cerrada)="b.cerrar()" aria-label="Buscar en la tienda">
      <form class="campo" role="search" (submit)="todos($event)">
        <input class="n-campo" type="search" autofocus autocomplete="off" enterkeyhint="search" [value]="b.texto()" (keydown.escape)="$event.preventDefault(); b.cerrar()" (input)="b.escribir($any($event.target).value)"
               [placeholder]="s().titulo || '¿Qué buscas?'" [attr.aria-label]="s().textos['campo'] || 'Buscar un producto, una marca o un ingrediente'">
        <button type="button" class="cerrar" (click)="b.cerrar()">Cerrar</button>
      </form>

      <p class="n-solo-lector" role="status">{{ anuncio() }}</p>
      <div class="cuerpo">
        @if (!b.activo()) {
          <p class="ayuda">{{ s().textos['campo'] }}</p>
          <div class="ideas">
            @for (i of s().items; track i.id) { <button type="button" class="n-filtro" (click)="b.escribir(i.titulo)">{{ i.titulo }}</button> }
          </div>
          <ul class="atajos">
            @for (c of catalogo.categorias(); track c.slug) {
              <li><a [routerLink]="['/categoria', c.slug]" (click)="b.cerrar()"><span class="n-t3">{{ c.nombre }}</span></a></li>
            }
          </ul>
        } @else {
          @if (b.sinResultados()) { <p class="n-t3 nada">{{ vacio() }}</p> }
          @if (b.aviso() || b.aclaracion(); as a) { <p class="ayuda">{{ a }}</p> }
          @if (arriba().length || b.sinResultados()) {
            <ul class="atajos">
              @for (a of arriba(); track a.tipo + a.nombre) {
                <li><a [routerLink]="a.ruta" [queryParams]="a.parametros" [fragment]="a.ancla" (click)="b.cerrar()"><span class="n-t3">{{ a.nombre }}</span><small>{{ a.detalle }}</small></a></li>
              }
              @if (b.sinResultados()) { <li><a [href]="b.whatsapp()" target="_blank" rel="noopener" (click)="contacto()"><span class="n-t3">{{ textoWhatsapp() }}</span></a></li> }
            </ul>
          }
          @if (b.sugerencias().length) {
            <ul class="ideas pegadas">
              @for (a of b.sugerencias(); track a.tipo + a.nombre) {
                <li><a class="n-filtro" [routerLink]="a.ruta" [queryParams]="a.parametros" (click)="b.cerrar()"><span>@if (partes(a.nombre); as p) {{{ p[0] }}{{ p[1] }}<b>{{ p[2] }}</b>} @else {{{ a.nombre }}}</span></a></li>
              }
            </ul>
          }
          @if (b.total()) {
            <ul class="productos">
              @for (v of b.productos(); track v.clave) {
                <li><a [routerLink]="v.ruta" (click)="b.cerrar()">
                  <span class="foto">@if (v.foto; as f) { <n-imagen [imagen]="f" alt="" encaje="cubrir" tamanos="72px" /> } @else { <n-imagen class="fundir" [imagen]="v.imagen" alt="" apoyo="50% 100%" /> }</span>
                  <span class="datos"><b>{{ v.belleza ? v.tipoProducto : v.nombreCorto }}</b><small>{{ v.marca }}@if (v.belleza) { {{ v.nombreCorto }}}</small><span class="cuanto">{{ v.precio.texto }}@if (condiciones.puesto(v, v.precio.valor); as x) { <small>{{ x }}</small> }@if (v.perfume && !v.comprable) { <small>&ngsp;{{ v.estadoTexto }}</small> }</span></span>
                </a></li>
              }
            </ul>
            <button type="button" class="n-enlace" (click)="todos()">Ver {{ b.total() === 1 ? 'el resultado' : 'los ' + b.total() + ' resultados' }} en el catálogo</button>
          } @else if (b.sinResultados()) {
            <p class="ayuda">{{ s().textos['sugerencias'] }}</p>
            <div class="ideas">@for (i of s().items; track i.id) { <button type="button" class="n-filtro" (click)="b.escribir(i.titulo)">{{ i.titulo }}</button> }</div>
          } @else if (!b.atajos().length) { <p class="ayuda">Buscando…</p> }
          @if (b.otrasPaginas().length) {
            <ul class="atajos otras">
              @for (a of b.otrasPaginas(); track a.nombre) {
                <li><a [routerLink]="a.ruta" [queryParams]="a.parametros" [fragment]="a.ancla" (click)="b.cerrar()"><span class="n-t3">{{ a.nombre }}</span><small>{{ a.detalle }}</small></a></li>
              }
            </ul>
          }
        }
      </div>
    </dialog>
  `,
  styles: `
    /* Celular: pantalla completa. Computadora: panel que baja desde arriba, sin tapar todo. */
    .hoja { border: 0; padding: 0; margin: 0; width: 100vw; max-width: none; height: 100dvh; max-height: none; background: #fff; color: var(--n-tinta); overscroll-behavior: contain; }
    .hoja::backdrop { background: #30302466; }
    .campo { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 8px; padding: calc(8px + env(safe-area-inset-top, 0px)) 6px 8px 16px; background: #fff; border-bottom: 1px solid var(--n-linea); }
    .campo input { flex: 1; min-width: 0; } input::-webkit-search-cancel-button { display: none; }
    .cerrar { flex: none; min-height: 44px; padding-inline: 10px; border: 0; background: none; color: inherit; font: inherit; font-size: var(--n-t-chico); cursor: pointer; text-decoration: underline; text-underline-offset: .25em; text-decoration-thickness: 1px; }
    .cuerpo { padding: 20px 16px 48px; }
    .ayuda { color: var(--n-gris); margin-bottom: 12px; font-size: var(--n-t-chico); }
    .nada { margin-bottom: 14px; }
    .ideas { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 28px; }
    .pegadas { list-style: none; padding: 0; margin-bottom: 20px; } .pegadas b { font-weight: 700; }
    .otras { margin: 20px 0 0; }
    .atajos { list-style: none; padding: 0; margin-bottom: 28px; }
    .atajos a { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; border-bottom: 1px solid var(--n-linea); text-decoration: none; }
    .atajos .n-t3 { font-size: 1rem; } .atajos a:hover .n-t3 { text-decoration: underline; text-underline-offset: .25em; }
    small { font-size: var(--n-t-minimo); color: var(--n-gris); font-weight: 400; }
    .productos { list-style: none; padding: 0; display: grid; gap: 16px var(--n-hueco); margin-bottom: 16px; }
    .productos a { display: flex; gap: 14px; align-items: center; text-decoration: none; }
    .foto { flex: none; width: 72px; height: 90px; background: var(--n-foto); border-radius: var(--n-radio); overflow: hidden; } .foto n-imagen { height: 100%; } .fundir { padding: 10px; mix-blend-mode: multiply; }
    .datos { display: grid; gap: 2px; line-height: 1.35; } .datos b { font-weight: 600; } .datos .cuanto { font-weight: 600; margin-top: 2px; }
    .productos a:hover b { text-decoration: underline; text-underline-offset: .2em; }
    @media (min-width: 1000px) {
      .hoja { margin: 0 auto; width: 760px; height: auto; max-height: min(86vh, 860px); border-radius: 0 0 var(--n-radio) var(--n-radio); }
      .campo { padding: 16px 14px 16px 28px; } .cuerpo { padding: 20px 28px 32px; } .atajos { columns: 2; column-gap: 28px; } .atajos li { break-inside: avoid; } .productos { grid-template-columns: 1fr 1fr; }
    }
  `,
  host: { '(document:keydown)': 'tecla($event)' },
})
export class BuscadorComponent {
  protected readonly b = inject(BuscadorService);
  protected readonly catalogo = inject(CatalogoService);
  protected readonly condiciones = inject(CondicionesService);
  private contenido = inject(ContenidoService);
  private router = inject(Router);
  protected readonly s = computed(() => this.contenido.seccion('buscador', 'buscador'));
  protected readonly vacio = computed(() => (this.s().textos['vacio'] || 'No encontramos «{texto}».').replace('{texto}', this.b.texto().trim()));

  /** WhatsApp va directo, con lo buscado ya escrito: el paso por Contacto sobra. */
  protected readonly seguir = computed(() => this.b.atajos().filter((a) => a.tipo !== 'ayuda' || a.ruta[0] !== '/contacto'));
  /** Antes de los productos: la página que se escribió entera o, sin resultados, a dónde seguir. */
  protected readonly arriba = computed(() => (this.b.sinResultados() ? this.seguir() : this.b.paginas()));
  /** El nombre partido, para poner en negrita lo que falta escribir. */
  protected partes(nombre: string) { return loQueFalta(nombre, this.b.texto()); }
  protected readonly textoWhatsapp = computed(() => this.s().acciones.find((a) => a.destino === '/contacto')?.texto || 'Pregúntanos por WhatsApp');
  protected contacto() { trackContact({ content_name: 'WhatsApp buscador' }); }

  /** Lo que oye el lector de pantalla: un resumen cuando se deja de escribir, no la lista entera con cada letra. */
  protected readonly anuncio = signal('');
  private readonly resumen = computed(() => {
    const b = this.b, n = b.total(), m = this.seguir().length;
    if (!b.abierto() || !b.activo()) return '';
    if (b.sinResultados()) return `${this.vacio()} Hay ${m + 1} formas de seguir.`;
    if (!n && !m) return 'Buscando';
    return [b.aviso() || b.aclaracion(), n ? (n === 1 ? '1 producto.' : `${n} productos.`) : '', m ? (m === 1 ? '1 página relacionada.' : `${m} páginas relacionadas.`) : ''].filter(Boolean).join(' ');
  });
  constructor() {
    effect((limpiar) => {
      const r = this.resumen();
      const t = setTimeout(() => this.anuncio.set(r), 600);
      limpiar(() => clearTimeout(t));
    });
  }

  protected todos(ev?: Event) {
    ev?.preventDefault();
    if (!this.b.texto().trim()) return;
    void this.router.navigate(['/catalogo'], { queryParams: this.b.parametrosTodos() });
    this.b.cerrar();
  }
  protected tecla(ev: KeyboardEvent) {
    const t = ev.target as HTMLElement;
    if (ev.key !== '/' || ev.ctrlKey || ev.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName) || t?.isContentEditable) return;
    ev.preventDefault();
    this.b.abrir();
  }
}
