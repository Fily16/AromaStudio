import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ConsolidadoStateService } from '../../../services/consolidado-state.service';
import { openWhatsApp } from '../../../shared/whatsapp.util';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { FichaPerfumeStore } from '../../nucleo/ficha-perfume.store';
import { CanalPerfume, VistaProducto } from '../../nucleo/modelos';
import { MINIMO_ENCARGO, SEPARACION_POR_UNIDAD, ahorroPerfume, generoTexto } from '../../nucleo/perfumes';
import { soles } from '../../nucleo/texto';
import {
  AvisosService, BarraCompraComponent, BotonComponent, CompararComponent, FavoritoComponent, ImagenComponent, MigasComponent, TarjetaProductoComponent, plazoCorto, usarEncabezado, usarSeo,
} from '../../ui';
import { sinFondo } from '../catalogo/partes/estante';

/** Una lista dicha como se habla: «jengibre, limón y menta». */
export function enFrase(lista: string[]): string {
  return lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(lista.at(-1)!) ? 'e' : 'y'} ${lista.at(-1)}`;
}

/** Ficha de perfume: la pirámide olfativa es el paisaje, y el frasco la recorre de la salida al fondo. */
@Component({
  selector: 'n-perfume',
  imports: [BarraCompraComponent, BotonComponent, CompararComponent, FavoritoComponent, ImagenComponent, MigasComponent, RouterLink, TarjetaProductoComponent],
  providers: [FichaPerfumeStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './perfume.component.html',
  styleUrl: './perfume.component.css',
})
export class PerfumeComponent {
  protected readonly s = inject(FichaPerfumeStore);
  protected readonly bolsa = inject(BolsaService);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  private cs = inject(ConsolidadoStateService);
  protected readonly soles = soles;
  protected readonly minimo = MINIMO_ENCARGO;
  protected readonly separacion = SEPARACION_POR_UNIDAD;

  protected readonly titulos = computed(() => ({
    compra: this.contenido.seccion('perfume', 'compra').textos, notas: this.contenido.seccion('perfume', 'notas'), juntos: this.contenido.seccion('perfume', 'juntos'), similares: this.contenido.seccion('perfume', 'similares'),
  }));
  protected readonly juntos = this.s.juntos;
  protected readonly similares = this.s.similares;
  protected readonly sugerencias = this.s.sugerencias;
  protected readonly hayInmediata = computed(() => this.catalogo.perfumes().some((v) => v.estado === 'inmediata'));
  protected readonly recortado = computed(() => { const v = this.s.vista(); return !!v && sinFondo(v); });
  protected readonly genero = computed(() => generoTexto(this.s.producto()?.category));
  protected readonly migas = computed(() => {
    const v = this.s.vista();
    return v ? [{ texto: 'Catálogo', ruta: '/catalogo' }, { texto: 'Perfumes', ruta: '/categoria/perfumes' }, { texto: v.marca, ruta: '/catalogo', parametros: { tipo: 'perfume', marca: v.marcaSlug } }, { texto: v.nombreCorto }] : [];
  });

  /** De qué canal es el precio y qué significa, en palabras. */
  protected readonly canales = computed(() => this.s.canales().map((c) => ({
    ...c, elegido: this.s.canal()?.canal === c.canal,
    detalle: c.canal === 'STOCK' ? 'Está en Lima. Pide desde una unidad.'
      : c.disponible ? `Llega con el próximo lote. Desde ${MINIMO_ENCARGO} unidades en total.` : 'Espera la próxima apertura.',
  })));
  protected readonly plazo = computed(() => {
    const a = this.cs.announcement();
    const ms = a === 'closes' ? this.cs.remainingMs() : a === 'opens' ? this.cs.remainingToOpenMs() : null;
    return ms ? { texto: a === 'closes' ? 'Los encargos cierran en' : 'Los encargos abren en', reloj: plazoCorto(ms) } : null;
  });
  /** Con otra forma de pedirlo disponible, la cerrada no ocupa el selector ni enseña precio: queda dicha en una línea. */
  protected readonly elegibles = computed(() => {
    const cs = this.canales();
    return cs.some((c) => c.disponible) ? cs.filter((c) => c.disponible) : cs;
  });
  protected readonly porEncargo = computed(() => this.s.canal()?.canal === 'CONSOLIDADO');
  protected readonly antes = computed(() => {
    const p = this.s.producto(), precio = this.s.precio();
    return p && precio && this.s.puedeComprar() ? ahorroPerfume(p, precio) : null;
  });
  protected readonly textoBoton = computed(() => this.porEncargo() ? this.contenido.t('agregar_encargo', 'Encargar') : this.contenido.t('agregar_pedido', 'Agregar al pedido'));

  protected readonly capas = computed(() => {
    const t = this.titulos().notas.textos;
    const p = this.s.perfil();
    return [
      { id: 'salida', nombre: 'Salida', que: t['salida'] || 'Lo primero que sientes', notas: p.salida },
      { id: 'corazon', nombre: 'Corazón', que: t['corazon'] || 'Lo que aparece después', notas: p.corazon },
      { id: 'fondo', nombre: 'Fondo', que: t['fondo'] || 'Lo que se queda en la piel', notas: p.fondo },
    ].filter((c) => c.notas.length);
  });
  /** Una frase, no una fila de etiquetas. Ocasión y estación se deducen de las notas: se dice «sugerido». */
  protected readonly perfilFrase = computed(() => {
    const p = this.s.perfil();
    const est = p.estaciones.length === 4 ? 'todo el año' : enFrase(p.estaciones.map((x) => x.nombre.toLowerCase()));
    const oc = p.ocasion ? (p.ocasion.slug === 'versatil' ? 'el día y la noche' : p.ocasion.slug === 'dia' ? 'el día' : 'la noche') : '';
    const para = [oc, est].filter(Boolean);
    return { familia: p.familia, para: para.length ? `Va bien para ${para.join(', en ')}.` : '' };
  });

  /** La barra de compra sale cuando el botón principal ya no se ve. */
  private boton = viewChild<ElementRef<HTMLElement>>('comprar');
  protected readonly botonALaVista = signal(true);

  constructor() {
    usarEncabezado({ tono: '#F6F0EA' });
    usarSeo('perfume', () => { const v = this.s.vista(); return v ? `${v.marca} ${v.nombreCorto}` : 'Perfume'; });
    inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe((p) => this.s.cargar(Number(p.get('id'))));
    let io: IntersectionObserver | undefined;
    afterRenderEffect(() => {
      const el = this.boton()?.nativeElement;
      io?.disconnect();
      if (!el || typeof IntersectionObserver !== 'function') { this.botonALaVista.set(true); return; }
      io = new IntersectionObserver(([e]) => this.botonALaVista.set(e.isIntersecting || e.boundingClientRect.top > 0));
      io.observe(el);
    });
    inject(DestroyRef).onDestroy(() => io?.disconnect());
  }

  protected canal(c: CanalPerfume) { this.s.elegirCanal(c); }
  protected cantidad(d: number) { const r = this.s.cambiarCantidad(d); if (!r.ok) this.avisos.mostrar(r); }
  protected agregar() { this.avisos.mostrar(this.s.agregar(), { texto: 'Ver pedido', ruta: '/cart' }); }
  protected avisame(v: VistaProducto) {
    openWhatsApp(`Hola, Nurevia. Avísenme cuando abran los encargos: quiero el perfume ${v.marca} ${v.nombreCorto}${v.tamano ? ` (${v.tamano})` : ''}.`, { content_name: `${v.marca} - ${v.nombreCorto}` });
  }
  protected preguntar(v: VistaProducto) {
    openWhatsApp(`Hola, Nurevia. Me interesa el perfume ${v.marca} ${v.nombreCorto}${v.tamano ? ` (${v.tamano})` : ''}. ¿Cuándo puedo pedirlo?`, { content_name: `${v.marca} - ${v.nombreCorto}` });
  }
}
