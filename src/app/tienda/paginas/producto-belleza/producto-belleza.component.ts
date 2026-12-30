import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, linkedSignal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { CondicionesService } from '../../nucleo/condiciones.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerProducto } from '../../nucleo/eventos';
import { rangoRegalo } from '../../nucleo/filtros';
import { ImagenEditable, VistaProducto } from '../../nucleo/modelos';
import { PielService } from '../../nucleo/piel.service';
import { RegaloService } from '../../nucleo/regalo.service';
import { RutinasService, conRetinoide } from '../../nucleo/rutinas';
import { VistosService } from '../../nucleo/vistos.service';
import {
  AcordeonComponent, AvisosService, BarraCompraComponent, BotonComponent, ClientesComponent, CompararPrecioComponent, ComprarComponent, CompromisosComponent, DestinoComponent, EnvioCortoComponent, EnvioYPagoComponent, FavoritoComponent, GuiaPielComponent, ImagenComponent, MigasComponent, OpinionesComponent, OpinionesCortoComponent, OtrasTiendasComponent, RegaloComponent, TramosComponent,
  TarjetaProductoComponent, VisorFotosComponent, usarSeo,
} from '../../ui';
import { aLaVista } from '../a-la-vista';
import { enFrase, pielCorta } from '../frase';
import { RutinaComponent } from '../rutinas/partes/rutina.component';
import { enlazarIngredientes } from './ingredientes';

/** Ficha de belleza: foto, qué es, si me sirve (piel, para qué, qué se siente), los tres precios, agregar y el envío. Debajo, plegado, lo que dice la marca. */
@Component({
  selector: 'n-producto-belleza',
  imports: [
    AcordeonComponent, BarraCompraComponent, BotonComponent, ClientesComponent, CompararPrecioComponent, ComprarComponent, CompromisosComponent, DestinoComponent, EnvioCortoComponent, EnvioYPagoComponent, FavoritoComponent, GuiaPielComponent, ImagenComponent, MigasComponent, OpinionesComponent, OpinionesCortoComponent, OtrasTiendasComponent, RegaloComponent, TramosComponent,
    RouterLink, RutinaComponent, TarjetaProductoComponent, VisorFotosComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './producto-belleza.component.html',
  styleUrls: ['../ficha.css', './producto-belleza.component.css'],
})
export class ProductoBellezaComponent {
  private catalogo = inject(CatalogoService);
  private textos = inject(ContenidoService);
  protected readonly bolsa = inject(BolsaService);
  private vistos = inject(VistosService);
  private pielElegida = inject(PielService);
  private avisos = inject(AvisosService);
  private condiciones = inject(CondicionesService);
  private rutinas = inject(RutinasService);
  private injector = inject(Injector);
  private pista = viewChild<ElementRef<HTMLElement>>('pista');
  private compraEl = viewChild<string, ElementRef<HTMLElement>>('comprar', { read: ElementRef });

  private slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  protected readonly v = computed(() => this.catalogo.bellezaPorSlug(this.slug()));
  protected readonly b = computed(() => this.v()?.belleza ?? null);

  protected s(id: string) { return this.textos.seccion('producto', id); }
  protected t(clave: string, respaldo = '') { return this.s('compra').textos[clave] || respaldo; }


  protected readonly migas = computed(() => { const v = this.v(); return v ? [{ texto: 'Productos', ruta: '/catalogo' }, { texto: v.categoriaNombre, ruta: ['/categoria', v.categoria] }, { texto: v.nombreCorto }] : []; });
  /** Foto principal y, después, las oficiales. */
  protected readonly fotos = computed(() => { const v = this.v(), b = this.b(); return v && b ? [v.foto ?? v.imagen, ...b.galeria] : []; });
  protected readonly foto = linkedSignal(() => { this.slug(); return 0; });
  /** Computadora: las dos que siguen van chicas debajo de la grande. Con menos de tres fotos, ninguna. */
  protected readonly siguen = computed(() => { const n = this.fotos().length, i = this.foto(); return n < 3 ? [] : [(i + 1) % n, (i + 2) % n]; });
  protected verFoto(i: number) {
    this.foto.set(i);
    const p = this.pista()?.nativeElement, li = p?.children[i] as HTMLElement | undefined;
    if (p && li) p.scrollLeft = li.offsetLeft;
  }
  protected ampliar(f: ImagenEditable) { return `${this.textos.t('foto_ampliar', 'Ver la foto en grande')}: ${f.alt}`; }
  /** Al cerrar la foto grande, la ficha queda en la que se estaba viendo, con el foco en ella. */
  protected volver(i: number) {
    if (i !== this.foto()) this.verFoto(i);
    afterNextRender(() => this.pista()?.nativeElement.children[i]?.querySelector('button')?.focus({ preventScroll: true }), { injector: this.injector });
  }
  /** Celular: la foto que quedó a la vista al deslizar. */
  protected deslizo(ev: Event) {
    const p = ev.target as HTMLElement, paso = (p.children[1] as HTMLElement | undefined)?.offsetLeft ?? 0, primera = (p.children[0] as HTMLElement).offsetLeft;
    // En computadora la fila no se desliza: manda la miniatura elegida.
    if (paso > primera) this.foto.set(Math.min(this.fotos().length - 1, Math.round(p.scrollLeft / (paso - primera))));
  }

  protected readonly dentro = computed(() => { const v = this.v(); return v ? this.bolsa.cantidadDe(v) : 0; });
  /** Los tres precios. Sin nada en la bolsa, «tu precio» es el que tendría al agregar esta unidad. */
  protected readonly escala = computed(() => { const b = this.b(); return b ? this.bolsa.belleza.escala(b, this.dentro() ? 0 : 1) : []; });
  /** «Llevar 6»: suma de este lo que falta para que todo el pedido llegue a ese precio. */
  protected llevar(hasta: number) {
    const v = this.v()!, r = this.bolsa.belleza.agregar(v.belleza!.slug, hasta - this.bolsa.belleza.unidades());
    this.avisos.mostrar(r, { texto: 'Ver bolsa', ruta: '/cart' }, this.condiciones.detalleAviso(v));
    // El renglón que tocó ya no está: el foco pasa a la cantidad.
    if (r.ok) afterNextRender(() => this.compraEl()?.nativeElement.querySelector<HTMLElement>('[data-mas]')?.focus({ preventScroll: true }), { injector: this.injector });
  }
  protected readonly consulta = computed(() => { const v = this.v(); return v ? this.bolsa.enlaceConsulta(v) : ''; });
  protected readonly compraALaVista = aLaVista(this.compraEl);

  protected readonly ingredientes = computed(() => { const b = this.b(); return b ? enlazarIngredientes(b, this.catalogo.ingredientes()) : []; });
  /** «¿Me sirve?», antes del precio: piel, para qué y qué se siente. Lo que la ficha no dice no tiene renglón. */
  protected readonly meSirve = computed(() => {
    const b = this.b();
    if (!b) return [];
    const piel = !this.s('piel').visible ? '' : b.avisoSensible ? `${pielCorta(b.piel)}. ${b.avisoSensible}` : pielCorta(b.piel, this.pielElegida.nombre());
    return [[this.t('fila_piel', 'Piel'), piel], [this.t('fila_para', 'Para qué'), b.paraQue], [this.t('fila_siente', 'Se siente'), b.seSiente],
      [this.t('fila_precaucion', 'Precaución'), conRetinoide(b) ? this.t('embarazo') : '']]
      .filter(([, dice]) => dice).map(([que, dice]) => ({ que, dice }));
  });
  /** Quizá es un regalo y esto no es para cualquier piel: se dice aquí, no en «Tus datos». (interruptor `vuelta3`) */
  private regalo = inject(RegaloService);
  protected readonly paraOtraPiel = computed(() => { const b = this.b(); return !!b && this.regalo.sinSaberPiel() && rangoRegalo(b) > 0; });
  /** Lo que más se pregunta antes de comprar, en una línea y solo con lo que dice la ficha. Aquí va el uso, el contenido y cuánto dura: no se repiten arriba ni abajo. */
  protected readonly rapidas = computed(() => {
    const v = this.v(), b = this.b();
    if (!v || !b) return [];
    const con = this.combina(), todo = b.piel.includes('todo tipo');
    const sensible = !this.s('piel').visible ? '' : b.avisoSensible || (b.piel.includes('sensible') ? 'Sí: la marca lo indica para piel sensible.' : todo ? 'La marca lo indica para todo tipo de piel.'
      : b.piel.length ? `La marca lo indica para piel ${enFrase(b.piel)}; no menciona la sensible.` : 'La marca no indica para qué tipo de piel es.');
    return [
      ['¿Sirve para piel sensible?', sensible],
      [b.paso === 'limpiar' ? '¿Cómo se usa?' : '¿Cuándo se usa?', b.usoCorto],
      ['¿Con qué se combina?', con.length ? `Con ${enFrase(con)}.` : ''],
      ['¿Cuánto trae?', v.tamano ? `${v.tamano}.${b.duracionAbierto ? ` Una vez abierto, dura ${b.duracionAbierto}.` : ''}` : ''],
    ].filter(([, dice]) => dice).map(([que, dice]) => ({ que, dice }));
  });
  /** Lo que lo acompaña más abajo (su rutina o los sueltos), por lo que es: «crema hidratante». Los que piden precaución no se recomiendan en una línea. */
  private readonly combina = computed(() => {
    const v = this.v(), r = this.rutina();
    if (!v || (!r && !this.s('rutina').visible)) return [];
    const otros = r ? r.piezas.map((x) => x.v) : this.grupos().find((g) => g.id === 'rutina')?.productos ?? [];
    return [...new Set(otros.filter((x) => x.clave !== v.clave && !(x.belleza && conRetinoide(x.belleza))).map((x) => x.tipoProducto.toLowerCase()))].slice(0, 2);
  });
  protected readonly precioAhora = computed(() => this.escala().find((f) => f.vigente)?.texto ?? this.v()?.precio.texto ?? '');

  /** «Se usa con…»: la rutina armada que lleva este producto. Si no hay, quedan los sueltos de «Combina con». */
  protected readonly rutina = computed(() => { const b = this.b(); return b && this.s('rutina').visible && this.v()?.estado !== 'consultar' ? this.rutinas.deProducto(b.slug, this.pielElegida.piel()) : null; });
  protected readonly tituloRutina = computed(() => {
    const otros = this.rutina()?.piezas.filter((x) => x.v.clave !== this.v()?.clave).map((x) => x.v.tipoProducto.toLowerCase()) ?? [];
    return this.rutinas.t('en_ficha', { otros: otros.join(' y ') });
  });

  /** Con qué combina, otros de lo mismo y lo ya visto. Un producto no sale dos veces y un grupo de uno solo no se pinta. */
  protected readonly grupos = computed(() => {
    const v = this.v();
    if (!v) return [];
    const armada = this.rutina(), ya = new Set([v.clave, ...(armada?.piezas.map((x) => x.v.clave) ?? [])]);
    const tomar = (l: VistaProducto[]) => { const r = l.filter((x) => !ya.has(x.clave)).slice(0, 4); if (r.length > 1) r.forEach((x) => ya.add(x.clave)); return r; };
    const suyos = this.catalogo.belleza().filter((x) => x.clave !== v.clave && x.estado !== 'consultar');
    const mismos = suyos.filter((x) => x.categoria === v.categoria), marca = suyos.filter((x) => x.marcaSlug === v.marcaSlug);
    return [
      { id: 'rutina', titulo: this.s('rutina').titulo, productos: armada ? [] : tomar(this.catalogo.complementos(v)) },
      mismos.length > 1 ? { id: 'similares', titulo: this.s('similares').titulo, productos: tomar(mismos) }
        : { id: 'similares', titulo: `Más de ${v.marca}`, productos: tomar(marca) },
      { id: 'vistos', titulo: this.s('vistos').titulo, productos: tomar(this.vistos.otros(v.clave)) },
    ].filter((g) => g.productos.length > 1 && this.s(g.id).visible);
  });

  constructor() {
    usarSeo('producto', () => { const p = this.v(); return p ? `${p.marca} ${p.nombreCorto}` : ''; }, () => { const b = this.b(); return b ? `compartir/${b.slug}.jpg` : null; });
    // Al pasar a otro producto, sus fotos empiezan por la primera.
    effect(() => { this.slug(); const p = this.pista()?.nativeElement; if (p) p.scrollLeft = 0; });
    // Un solo evento por producto visto, aunque los datos se refresquen.
    let visto = '';
    effect(() => {
      const v = this.v();
      if (v && v.clave !== visto) {
        visto = v.clave;
        this.vistos.registrar(v.clave);
        eventoVerProducto({ id: v.belleza!.slug, nombre: `${v.marca} - ${v.nombre}`, precio: v.precio.valor });
      }
    });
  }
}
