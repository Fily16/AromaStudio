import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConsolidadoStateService } from '../../../services/consolidado-state.service';
import { openWhatsApp } from '../../../shared/whatsapp.util';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { FichaPerfumeStore } from '../../nucleo/ficha-perfume.store';
import { CanalPerfume, ImagenEditable, VistaProducto } from '../../nucleo/modelos';
import { MINIMO_ENCARGO, SEPARACION_POR_UNIDAD, ahorroPerfume } from '../../nucleo/perfumes';
import { soles } from '../../nucleo/texto';
import { claveTiendas } from '../../nucleo/tiendas';
import { IMAGEN_RESPALDO } from '../../nucleo/validar-contenido';
import {
  AcordeonComponent, AvisosService, BarraCompraComponent, BotonComponent, CantidadComponent, DestinoComponent, EnvioCortoComponent, FavoritoComponent, CompararPrecioComponent, CompromisosComponent, EnvioYPagoComponent, RegaloComponent, ImagenComponent, MigasComponent, OtrasTiendasComponent,
  OpinionesComponent, OpinionesCortoComponent, TarjetaProductoComponent, VisorFotosComponent, paraQuienEnTarjeta, plazoCorto, usarSeo,
} from '../../ui';
import { aLaVista } from '../a-la-vista';
import { enFrase, olor } from '../frase';

/** Ficha de perfume: qué es, cómo se puede pedir hoy y a cuánto, agregar y el envío. Debajo, a qué huele. */
@Component({
  selector: 'n-perfume',
  imports: [
    AcordeonComponent, BarraCompraComponent, BotonComponent, CantidadComponent, DestinoComponent, EnvioCortoComponent, FavoritoComponent, CompararPrecioComponent, CompromisosComponent, EnvioYPagoComponent, RegaloComponent, ImagenComponent, MigasComponent, OtrasTiendasComponent, RouterLink,
    OpinionesComponent, OpinionesCortoComponent, TarjetaProductoComponent, VisorFotosComponent,
  ],
  providers: [FichaPerfumeStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './perfume.component.html',
  styleUrls: ['../ficha.css', './perfume.component.css'],
})
export class PerfumeComponent {
  protected readonly s = inject(FichaPerfumeStore);
  protected readonly bolsa = inject(BolsaService);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  private cs = inject(ConsolidadoStateService);
  protected readonly soles = soles; protected readonly claveTiendas = claveTiendas;
  protected readonly separacion = SEPARACION_POR_UNIDAD;

  protected readonly titulos = computed(() => ({
    compra: this.contenido.seccion('perfume', 'compra').textos, notas: this.contenido.seccion('perfume', 'notas'), juntos: this.contenido.seccion('perfume', 'juntos'), similares: this.contenido.seccion('perfume', 'similares'),
  }));
  protected readonly hayInmediata = computed(() => this.catalogo.perfumes().some((v) => v.estado === 'inmediata'));
  /** Solo si el proveedor lo dice: el servidor pone «unisex» cuando no lo sabe. */
  protected readonly genero = computed(() => { const p = this.s.producto(); return p ? paraQuienEnTarjeta(p) : ''; });
  protected readonly migas = computed(() => {
    const v = this.s.vista();
    return v ? [{ texto: 'Productos', ruta: '/catalogo' }, { texto: 'Perfumes', ruta: '/categoria/perfumes' }, { texto: v.nombreCorto }] : [];
  });

  /** De qué canal es el precio y qué significa, en palabras. */
  protected readonly canales = computed(() => this.s.canales().map((c) => ({
    ...c, elegido: this.s.canal()?.canal === c.canal,
    detalle: c.canal === 'STOCK' ? 'Está en Lima y no depende del encargo. Desde 1 unidad.'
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
  protected readonly textoBoton = computed(() => this.porEncargo() ? this.contenido.t('agregar_encargo', 'Encargar') : this.contenido.t('agregar', 'Agregar'));

  protected readonly capas = computed(() => {
    const t = this.titulos().notas.textos;
    const p = this.s.perfil();
    return [
      { id: 'salida', nombre: 'Salida', que: t['salida'] || 'Lo primero que sientes', notas: p.salida },
      { id: 'corazon', nombre: 'Corazón', que: t['corazon'] || 'Lo que aparece después', notas: p.corazon },
      { id: 'fondo', nombre: 'Fondo', que: t['fondo'] || 'Lo que se queda en la piel', notas: p.fondo },
    ].filter((c) => c.notas.length);
  });
  /** A qué huele, junto al nombre. */
  protected readonly olor = computed(() => { const p = this.s.perfil(); return olor(p.salida, p.corazon, p.fondo); });
  /** Una frase, no una fila de etiquetas. Ocasión y estación se deducen de las notas: se dice «sugerido». */
  protected readonly perfilFrase = computed(() => {
    const p = this.s.perfil();
    const est = p.estaciones.length === 4 ? 'todo el año' : enFrase(p.estaciones.map((x) => x.nombre.toLowerCase()));
    const oc = p.ocasion ? (p.ocasion.slug === 'versatil' ? 'el día y la noche' : p.ocasion.slug === 'dia' ? 'el día' : 'la noche') : '';
    const para = [oc, est].filter(Boolean);
    return { familia: p.familia, para: para.length ? `Va bien para ${para.join(', en ')}.` : '' };
  });

  protected readonly grupos = computed(() => {
    const t = this.titulos();
    /** Primero lo que se puede pedir hoy; lo demás conserva su orden. */
    const hoyPrimero = (l: VistaProducto[]) => [...l].sort((a, b) => Number(b.comprable) - Number(a.comprable)).slice(0, 4);
    return [
      { id: 'juntos', s: t.juntos, productos: this.s.juntos().length > 1 ? hoyPrimero(this.s.juntos()) : [] },
      { id: 'similares', s: t.similares, productos: hoyPrimero(this.s.similares()) },
    ].filter((g) => g.s.visible && g.productos.length).map((g) => ({ id: g.id, titulo: g.s.titulo, productos: g.productos }));
  });

  private readonly id = signal(0);
  /** Mientras llegan los datos ya se ve la foto: las que están en la tienda se conocen por el número del perfume. */
  protected readonly fotoPropia = computed<ImagenEditable | null>(() => {
    const id = this.id(), r = this.contenido.tienda().perfumes.recortes[id];
    return r ? { src: `contenido/img/perfumes/${id}.webp`, srcMovil: `contenido/img/perfumes/${id}-m.webp`, alt: '', ancho: r.ancho, alto: r.alto } : null;
  });

  /** La foto para verla en grande. Las propias traen una copia mayor sobre blanco (`<id>-blanco.webp`); las del panel, la suya. Sin foto, nada. */
  protected readonly fotoGrande = computed<ImagenEditable[]>(() => {
    const f = this.s.vista()?.imagen;
    if (!f || f.src === IMAGEN_RESPALDO) return [];
    return [{ ...f, src: f.src.replace(/^(contenido\/img\/perfumes\/\d+)\.webp$/, '$1-blanco.webp'), srcMovil: f.src }];
  });
  protected t(clave: string, respaldo: string) { return this.contenido.t(clave, respaldo); }

  private boton = viewChild<ElementRef<HTMLElement>>('comprar');
  protected readonly botonALaVista = aLaVista(this.boton);

  constructor() {
    usarSeo('perfume', () => { const v = this.s.vista(); return v ? `${v.marca} ${v.nombreCorto}` : 'Perfume'; });
    inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe((p) => { this.id.set(Number(p.get('id'))); this.s.cargar(this.id()); });
  }

  protected canal(c: CanalPerfume) { this.s.elegirCanal(c); }
  protected cantidad(d: number) { const r = this.s.cambiarCantidad(d); if (!r.ok) this.avisos.mostrar(r); }
  protected agregar() { const v = this.s.vista(); this.avisos.mostrar(this.s.agregar(), { texto: 'Ver bolsa', ruta: '/cart' }, v ? { foto: v.foto ?? v.imagen } : {}); }
  protected avisame(v: VistaProducto) {
    openWhatsApp(`Hola, Nurevia. Avísenme cuando abran los encargos: quiero el perfume ${v.marca} ${v.nombreCorto}${v.tamano ? ` (${v.tamano})` : ''}.`, { content_name: `${v.marca} - ${v.nombreCorto}` });
  }
  protected preguntar(v: VistaProducto) {
    openWhatsApp(`Hola, Nurevia. Me interesa el perfume ${v.marca} ${v.nombreCorto}${v.tamano ? ` (${v.tamano})` : ''}. ¿Cuándo puedo pedirlo?`, { content_name: `${v.marca} - ${v.nombreCorto}` });
  }
}
