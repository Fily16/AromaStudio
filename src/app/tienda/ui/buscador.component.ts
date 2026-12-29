import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { BuscadorService } from '../nucleo/buscador.service';
import { CatalogoService } from '../nucleo/catalogo.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { trackContact } from '../../shared/whatsapp.util';
import { HojaDirective } from './hoja.directive';
import { ImagenComponent } from './imagen.component';

/** Buscador a pantalla completa: se abre desde el encabezado o con la tecla «/». */
@Component({
  selector: 'n-buscador',
  imports: [HojaDirective, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog class="hoja" [nHoja]="b.abierto()" (cerrada)="b.cerrar()" aria-label="Buscar en la tienda">
      <form class="campo" role="search" (submit)="todos($event)">
        <input type="search" autofocus autocomplete="off" enterkeyhint="search" [value]="b.texto()" (input)="b.escribir($any($event.target).value)"
               [placeholder]="s().titulo || '¿Qué buscas?'" [attr.aria-label]="s().textos['campo'] || 'Buscar un producto, una marca o un ingrediente'">
        <button type="button" class="cerrar" (click)="b.cerrar()">Cerrar</button>
      </form>

      <p class="n-solo-lector" role="status">{{ anuncio() }}</p>
      <div class="cuerpo">
        @if (!b.activo()) {
          <p class="ayuda">{{ s().textos['campo'] }}</p>
          <div class="ideas">
            @for (i of s().items; track i.id) { <button type="button" (click)="b.escribir(i.titulo)">{{ i.titulo }}</button> }
          </div>
          <ul class="atajos">
            @for (c of catalogo.categorias(); track c.slug) {
              <li><a [routerLink]="['/categoria', c.slug]" (click)="b.cerrar()"><span class="n-t3">{{ c.nombre }}</span></a></li>
            }
          </ul>
        } @else {
          @if (b.sinResultados()) { <p class="n-t2 nada">{{ vacio() }}</p> }
          @if (b.aclaracion(); as a) { <p class="ayuda">{{ a }}</p> }
          @if (seguir().length || b.sinResultados()) {
            <ul class="atajos">
              @for (a of seguir(); track a.tipo + a.nombre) {
                <li><a [routerLink]="a.ruta" [queryParams]="a.parametros" [fragment]="a.ancla" (click)="b.cerrar()"><span class="n-t3">{{ a.nombre }}</span><small>{{ a.detalle }}</small></a></li>
              }
              @if (b.sinResultados()) { <li><a [href]="b.whatsapp()" target="_blank" rel="noopener" (click)="contacto()"><span class="n-t3">{{ textoWhatsapp() }}</span></a></li> }
            </ul>
          }
          @if (b.total()) {
            <ul class="productos">
              @for (v of b.productos(); track v.clave) {
                <li><a [routerLink]="v.ruta" (click)="b.cerrar()">
                  <span class="foto" [style.background]="v.tono"><n-imagen [class.fundir]="v.tipo === 'perfume'" [imagen]="v.imagen" alt="" apoyo="50% 100%" /></span>
                  <span class="datos"><small>{{ v.marca }}</small><b>{{ v.nombreCorto }}</b><span>{{ v.precio.texto }} <small>{{ v.precio.explicacion }}</small></span></span>
                </a></li>
              }
            </ul>
            <button type="button" class="n-enlace" (click)="todos()">Ver {{ b.total() === 1 ? 'el resultado' : 'los ' + b.total() + ' resultados' }} en el catálogo</button>
          } @else if (b.sinResultados()) {
            <p class="ayuda">{{ s().textos['sugerencias'] }}</p>
            <div class="ideas">@for (i of s().items; track i.id) { <button type="button" (click)="b.escribir(i.titulo)">{{ i.titulo }}</button> }</div>
          } @else if (!b.atajos().length) { <p class="ayuda">Buscando…</p> }
        }
      </div>
    </dialog>
  `,
  styles: `
    .hoja { border: 0; padding: 0; margin: 0; width: 100vw; max-width: none; height: 100dvh; max-height: none; background: #fff; color: var(--n-tinta); overscroll-behavior: contain; }
    .hoja[open] { animation: baja var(--n-medio) var(--n-pliegue); transform-origin: 50% 0; }
    @keyframes baja { from { transform: translateY(-6%); opacity: 0; } }
    .campo { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 16px; padding: calc(12px + env(safe-area-inset-top, 0px)) var(--n-margen) 12px; background: #fff; border-bottom: 2px solid var(--n-tinta); }
    input { flex: 1; min-width: 0; border: 0; outline: none !important; box-shadow: none !important; background: none; color: inherit; border-radius: 0; appearance: none;
      font: 660 var(--n-t-1)/1.1 var(--n-letra); font-stretch: var(--n-ancho-titular); letter-spacing: -0.03em; padding: 6px 0; }
    input::placeholder { color: #a29c90; opacity: 1; }
    input::-webkit-search-cancel-button { display: none; }
    .campo:has(input:focus-visible) { border-bottom-width: 4px; padding-bottom: 10px; }
    .cerrar { min-height: 44px; border: 0; background: none; color: inherit; font: inherit; font-weight: 560; cursor: pointer; }
    .cuerpo { padding: 26px var(--n-margen) 60px; }
    .ayuda { color: var(--n-piedra); margin-bottom: 14px; }
    .nada { margin-bottom: 18px; }
    .ideas { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 36px; }
    .ideas button { min-height: 44px; padding: 0 18px; border: 2px solid var(--n-tinta); background: none; font: inherit; font-weight: 560; cursor: pointer; color: inherit; }
    .ideas button:hover { background: var(--n-tinta); color: var(--n-papel); }
    .atajos { list-style: none; padding: 0; margin-bottom: 36px; border-top: 1px solid var(--n-linea); columns: 2 340px; column-gap: var(--n-hueco); }
    .atajos a { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 14px 0; border-bottom: 1px solid var(--n-linea); text-decoration: none; }
    .atajos li { break-inside: avoid; } .atajos a:hover .n-t3 { text-decoration: underline; text-underline-offset: .16em; }
    small { font-size: var(--n-t-minimo); color: var(--n-piedra); font-weight: 450; }
    .productos { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 12px var(--n-hueco); margin-bottom: 20px; }
    .productos a { display: flex; gap: 14px; align-items: center; text-decoration: none; }
    .foto { flex: none; width: 92px; height: 108px; padding: 10px 10px 0; } .foto n-imagen { height: 100%; } .fundir { mix-blend-mode: multiply; }
    .datos { display: grid; gap: 3px; line-height: 1.2; } .datos b { font-weight: 600; font-stretch: var(--n-ancho-dato); font-size: 1.125rem; }
    .productos a:hover b { text-decoration: underline; text-underline-offset: .18em; }
  `,
  host: { '(document:keydown)': 'tecla($event)' },
})
export class BuscadorComponent {
  protected readonly b = inject(BuscadorService);
  protected readonly catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private router = inject(Router);
  protected readonly s = computed(() => this.contenido.seccion('buscador', 'buscador'));
  protected readonly vacio = computed(() => (this.s().textos['vacio'] || 'No encontramos «{texto}».').replace('{texto}', this.b.texto().trim()));

  /** WhatsApp va directo, con lo buscado ya escrito: el paso por Contacto sobra. */
  protected readonly seguir = computed(() => this.b.atajos().filter((a) => a.tipo !== 'ayuda' || a.ruta[0] !== '/contacto'));
  protected readonly textoWhatsapp = computed(() => this.s().acciones.find((a) => a.destino === '/contacto')?.texto || 'Pregúntanos por WhatsApp');
  protected contacto() { trackContact({ content_name: 'WhatsApp buscador' }); }

  /** Lo que oye el lector de pantalla: un resumen cuando se deja de escribir, no la lista entera con cada letra. */
  protected readonly anuncio = signal('');
  private readonly resumen = computed(() => {
    const b = this.b, n = b.total(), m = this.seguir().length;
    if (!b.abierto() || !b.activo()) return '';
    if (b.sinResultados()) return `${this.vacio()} Hay ${m + 1} formas de seguir.`;
    if (!n && !m) return 'Buscando';
    return [b.aclaracion(), n ? (n === 1 ? '1 producto.' : `${n} productos.`) : '', m ? (m === 1 ? '1 página relacionada.' : `${m} páginas relacionadas.`) : ''].filter(Boolean).join(' ');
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
