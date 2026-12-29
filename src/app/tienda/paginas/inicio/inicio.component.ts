import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WHATSAPP_DISPLAY, trackContact, waLink } from '../../../shared/whatsapp.util';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { surtido } from '../../nucleo/cuenta-bolsa';
import { eventoVerPagina } from '../../nucleo/eventos';
import { ImagenEditable } from '../../nucleo/modelos';
import { plural, soles } from '../../nucleo/texto';
import { VistosService } from '../../nucleo/vistos.service';
import { AcordeonComponent, EnvioComponent, EscalaComponent, ImagenComponent, TarjetaProductoComponent, usarSeo } from '../../ui';
import { AccionComponent } from '../servicio-comun/accion.component';

const FOTO_NEGOCIOS: ImagenEditable = { src: 'contenido/img/categorias/negocios-320.webp', alt: '', ancho: 320, alto: 320, anchos: [320] };

/**
 * Inicio: qué se vende y desde cuánto, categorías, y enseguida productos con precio. Después, cómo se compra, para negocios,
 * perfumes y dudas. Las secciones, su orden y sus textos salen de tienda.json → paginas.inicio.
 */
@Component({
  selector: 'n-inicio',
  imports: [AccionComponent, AcordeonComponent, EnvioComponent, EscalaComponent, ImagenComponent, RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inicio.component.html',
  styleUrl: './inicio.component.css',
})
export class InicioComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private vistos = inject(VistosService);
  protected readonly bolsa = inject(BolsaService);
  protected readonly plural = plural;
  protected readonly wa = waLink(this.contenido.tienda().contacto.mensajeWhatsApp);
  protected readonly telefono = WHATSAPP_DISPLAY;

  protected readonly secciones = computed(() => this.contenido.secciones('inicio'));
  private s(id: string) { return this.contenido.seccion('inicio', id); }

  /** «Desde S/ 64 por unidad», con el precio de 1 unidad más bajo que hay hoy. */
  protected readonly desde = computed(() => {
    const precios = this.catalogo.paraBolsa().map((v) => v.precio.valor).filter((x) => x !== null);
    const [antes, despues] = (this.s('portada').textos['desde'] ?? '').split('{precio}');
    return precios.length && despues !== undefined ? { antes, precio: soles(Math.min(...precios)), despues } : null;
  });

  protected readonly categorias = computed(() => this.catalogo.categorias().filter((c) => c.imagen));
  private readonly nombresMenu = computed(() => new Map(this.contenido.tienda().menu.map((e) => [e.destino, e.texto])));
  /** El nombre corto del menú: «Sérums», no «Sérums y ampollas». */
  protected corto(slug: string, nombre: string) { return this.nombresMenu().get(`/categoria/${slug}`) ?? nombre; }
  protected readonly negocio = computed(() => {
    const e = this.contenido.tienda().menuAparte.find((x) => x.destino === '/mayorista');
    return e && this.s('negocio').visible ? { ...e, imagen: FOTO_NEGOCIOS } : null;
  });

  /** Los que elija el dueño en la sección «productos»; si no eligió, uno de cada tipo hasta 8. */
  protected readonly productos = computed(() => {
    const elegidos = this.s('productos').productos;
    const slugs = elegidos.length ? elegidos : surtido(this.catalogo.paraBolsa().map((v) => v.belleza!), 8).map((p) => p.slug);
    return slugs.map((s) => this.catalogo.bellezaPorSlug(s)).filter((v) => v !== null);
  });
  protected readonly ejemplo = computed(() => this.productos()[0] ?? null);
  /** Sin marcar cuál rige: aquí es un ejemplo, no el pedido de la persona. */
  protected readonly escala = computed(() => {
    const p = this.ejemplo()?.belleza?.precios, t = this.s('como-comprar').textos;
    return p ? ([[1, p.unidad ?? p.caja6], [6, p.caja6], [12, p.caja12]] as const).map(([desde, precio]) => ({ desde, etiqueta: t[`escala_${desde}`] ?? '', texto: soles(precio), vigente: false })) : [];
  });
  protected readonly deNegocio = computed(() => this.productos().slice(0, 4));
  /** Los que se pueden pedir hoy. */
  protected readonly perfumes = computed(() => {
    const todos = this.catalogo.destacadosPerfumes(), hoy = todos.filter((v) => v.comprable);
    return (hoy.length > 1 ? hoy : todos).slice(0, 4);
  });
  protected readonly recientes = computed(() => this.vistos.otros('', 4));
  protected t(clave: string, respaldo: string) { return this.contenido.t(clave, respaldo); }
  /** «de» no se queda solo al final de la línea. */
  protected junto(t: string) { return t.replace(/ (de|para|y) /g, ' $1\u00a0'); }
  protected contacto() { trackContact({ content_name: 'WhatsApp inicio' }); }

  constructor() {
    usarSeo('inicio');
    eventoVerPagina('Inicio');
  }
}
