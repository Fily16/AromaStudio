import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { waLink } from '../../../shared/whatsapp.util';
import { CajaService } from '../../nucleo/caja.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { ImagenEditable, PasoRutina } from '../../nucleo/modelos';
import { RutinaService } from '../../nucleo/rutina.service';
import { plural, soles } from '../../nucleo/texto';
import { AvisosService, BarraCompraComponent, BotonComponent, ImagenComponent, PlantaCajaComponent, TonoDirective } from '../../ui';
import { FOTOS } from '../servicio-comun/fotos';
import { foto, txt } from '../servicio-comun/textos';
import { Cajon, armarCajones, opcionesElegidas } from './guia';

/** El resultado: cuatro cajones, uno por paso, que se abren uno tras otro. */
@Component({
  selector: 'n-cajones-rutina',
  imports: [BarraCompraComponent, BotonComponent, ImagenComponent, PlantaCajaComponent, RouterLink, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cajones.component.html',
  styleUrl: './cajones.component.css',
})
export class CajonesRutinaComponent {
  /** Volver a la pregunta `n`. */
  readonly corregir = output<number>();
  readonly repetir = output<void>();

  protected readonly r = inject(RutinaService);
  protected readonly caja = inject(CajaService);
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  private cierre = viewChild<ElementRef<HTMLElement>>('cierre');
  protected readonly soles = soles;

  protected readonly s = computed(() => this.contenido.seccion('rutina', 'buscador'));
  protected readonly t = computed(() => {
    const s = this.s();
    return {
      resultado: txt(s, 'resultado', 'Tu rutina'), repetir: txt(s, 'repetir', 'Volver a empezar'), aCaja: txt(s, 'a_caja', 'Poner en mi caja'), aviso: txt(s, 'aviso', ''),
      tengo: txt(s, 'tengo', 'Ya lo tengo'), incluir: txt(s, 'incluir', 'Volver a incluirlo'), otras: txt(s, 'otras', 'También te sirve'), compartir: txt(s, 'compartir', 'Compartir mi rutina'),
      sinPiel: txt(s, 'sin_piel', 'Su ficha no dice para qué tipo de piel es.'), antes: txt(s, 'antes', 'Si tu piel se irrita con facilidad, consulta antes de usarlo.'),
      consultar: txt(s, 'consultar', 'Consultar por WhatsApp'),
    };
  });
  protected readonly respuestas = computed(() => this.r.preguntas().map((p, i) => ({
    i, pregunta: p.texto, texto: opcionesElegidas([p], this.r.respuestas())[0]?.texto ?? p.texto,
  })));

  private readonly cambios = signal<Partial<Record<PasoRutina, string>>>({});
  private readonly tengo = signal<ReadonlySet<PasoRutina>>(new Set());
  protected readonly cajones = computed(() => armarCajones(this.r.rutina(), this.cambios(), this.tengo()));
  protected readonly elegidos = computed(() => this.cajones().filter((c) => c.actual && !c.tengo && c.actual.producto.estado === 'caja').map((c) => c.actual!.producto));
  protected readonly total = computed(() => this.elegidos().reduce((s, v) => s + v.belleza!.precios.caja6, 0));
  protected readonly espacios = computed(() => this.elegidos().map((v) => v.belleza!));
  /** Lo que falta poner: si parte de la rutina ya está en la caja, no se duplica. */
  private readonly porPoner = computed(() => {
    const en = new Set(this.caja.espacios().filter((p) => !!p).map((p) => p!.slug));
    return this.elegidos().map((v) => v.belleza!.slug).filter((slug) => !en.has(slug));
  });
  protected readonly puesta = computed(() => this.elegidos().length > 0 && !this.porPoner().length);
  protected readonly resumen = computed(() => {
    const n = this.elegidos().length;
    if (!n) return 'No queda ningún paso por llevar.';
    const faltan = 6 - n;
    return `${plural(n, 'producto', 'productos')}, ${soles(this.total())} a precio de caja de 6. ${faltan > 0 ? `Para completar la caja ${faltan === 1 ? 'falta 1' : `faltan ${faltan}`}: puedes repetir o elegir otros.` : ''}`;
  });
  protected readonly cierreALaVista = signal(true);

  constructor() {
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.cierre()?.nativeElement;
      if (!el || typeof IntersectionObserver !== 'function') return;
      const io = new IntersectionObserver((e) => this.cierreALaVista.set(e.at(-1)!.isIntersecting || e.at(-1)!.boundingClientRect.top < 0));
      io.observe(el);
      salir.onDestroy(() => io.disconnect());
    });
  }

  /** Foto que muestra el gesto de ese paso con la textura del producto elegido. */
  protected retrato(c: Cajon): ImagenEditable {
    const textura = c.actual?.producto.belleza?.textura;
    const base = {
      limpiar: textura === 'aceite' ? FOTOS.aceite : FOTOS.lavado,
      tratar: textura === 'arcilla' ? FOTOS.mascarilla : FOTOS.serum,
      hidratar: textura === 'crema' ? FOTOS.hombreCrema : FOTOS.cremaDorso,
      proteger: textura === 'barra' ? FOTOS.protector : FOTOS.solLima,
    }[c.paso.slug];
    return foto(this.s(), c.paso.slug, base)!;
  }
  protected cambiar(paso: PasoRutina, clave: string) { this.cambios.update((c) => ({ ...c, [paso]: clave })); }
  protected alternarTengo(paso: PasoRutina) {
    this.tengo.update((t) => { const n = new Set(t); if (!n.delete(paso)) n.add(paso); return n; });
  }
  /** Se respondió el tipo de piel, pero la ficha de este producto no lo menciona: se dice. */
  protected sinPiel(c: Cajon): boolean {
    return !c.actual?.producto.belleza?.piel.length && opcionesElegidas(this.r.preguntas(), this.r.respuestas()).some((o) => !!o.piel);
  }
  protected consulta(c: Cajon) {
    const piel = opcionesElegidas(this.r.preguntas(), this.r.respuestas()).find((o) => o.piel)?.piel;
    return waLink(`Hola, Nurevia. Estoy armando mi rutina y no encontré producto para el paso «${c.paso.nombre}»${piel ? ` (piel: ${piel})` : ''}. ¿Qué me recomiendan?`);
  }
  protected poner() {
    const lista = this.porPoner();
    if (!lista.length) return;
    if (lista.length > this.caja.faltan()) {
      this.avisos.mostrar({ ok: false, mensaje: `En tu caja ${this.caja.faltan() === 1 ? 'queda 1 espacio' : `quedan ${this.caja.faltan()} espacios`} y a tu rutina le faltan ${lista.length}. Pásala a 12 o abre otra.` }, { texto: 'Ver mi caja', ruta: '/arma-tu-caja' });
      return;
    }
    const r = this.caja.agregarVarios(lista);
    this.avisos.mostrar(r.ok ? { ok: true, mensaje: `Tu rutina ya está en la caja. ${this.caja.pendiente()}` } : r, { texto: 'Ver mi caja', ruta: '/arma-tu-caja' });
  }
  protected async compartir() {
    const url = location.href;
    try {
      if (navigator.share) { await navigator.share({ title: 'Mi rutina en Nurevia', url }); return; }
      await navigator.clipboard.writeText(url);
      this.avisos.mostrar({ ok: true, mensaje: 'Enlace copiado. Pégalo donde quieras.' });
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') this.avisos.mostrar({ ok: false, mensaje: 'No se pudo copiar. Copia la dirección desde el navegador.' });
    }
  }
}
