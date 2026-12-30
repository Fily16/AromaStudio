import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WHATSAPP_DISPLAY, trackContact, waLink } from '../../../shared/whatsapp.util';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { surtido } from '../../nucleo/cuenta-bolsa';
import { EnvioService, PROVINCIA } from '../../nucleo/envio.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { ImagenEditable } from '../../nucleo/modelos';
import { plural, rellenar, soles } from '../../nucleo/texto';
import { VistosService } from '../../nucleo/vistos.service';
import { AcordeonComponent, EnvioComponent, IconoComponent, ImagenComponent, NombreIcono, TarjetaProductoComponent, usarSeo } from '../../ui';
import { EligeRutinaComponent } from '../rutinas/partes/elige-rutina.component';
import { AccionComponent } from '../servicio-comun/accion.component';

const ICONOS: Record<string, NombreIcono> = { recibir: 'pago', envios: 'agencia', original: 'original', entregados: 'entregado' };
const FOTO_NEGOCIOS: ImagenEditable = { src: 'contenido/img/categorias/negocios-320.webp', alt: '', ancho: 320, alto: 320, anchos: [320] };

/**
 * Inicio: qué se vende y desde cuánto, por qué confiar, categorías, y enseguida productos con precio. Después, rutinas
 * armadas, más productos, cómo se compra, para negocios, perfumes y dudas. Las secciones, su orden y sus textos salen de tienda.json → paginas.inicio.
 */
@Component({
  selector: 'n-inicio',
  imports: [AccionComponent, AcordeonComponent, EligeRutinaComponent, EnvioComponent, IconoComponent, ImagenComponent, RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inicio.component.html',
  styleUrl: './inicio.component.css',
})
export class InicioComponent {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private vistos = inject(VistosService);
  private envio = inject(EnvioService);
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

  /** Lo mismo que dicen la ficha y la bolsa, con sus mismos iconos. Sin título, se destaca el principio: «90 pedidos entregados» en Lima y… */
  protected readonly motivos = computed(() => this.s('portada').items.map((i) => {
    const texto = rellenar(i.texto, { dias: this.envio.dias(PROVINCIA) }), m = i.titulo ? null : /^(.+?) (en .+)$/.exec(texto);
    return m ? { ...i, titulo: m[1], texto: m[2] } : { ...i, texto };
  }));
  protected icono(id: string): NombreIcono { return ICONOS[id] ?? 'entregado'; }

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
