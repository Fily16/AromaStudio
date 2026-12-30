import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { VistaProducto } from '../../nucleo/modelos';
import { CartService } from '../../../services/cart.service';
import { MINIMO_ENCARGO } from '../../nucleo/perfumes';
import { plural } from '../../nucleo/texto';
import { listaEnTexto } from '../../nucleo/lista-guardada';
import { FavoritosService } from '../../nucleo/favoritos.service';
import { PrimerosComponent } from '../servicio-comun/primeros.component';
import { AvisosService, BotonComponent, TarjetaProductoComponent, usarSeo } from '../../ui';

/** Lo guardado en este navegador, en la misma lista del catálogo. La marca de cada tarjeta lo quita. */
@Component({
  selector: 'n-favoritos',
  imports: [BotonComponent, PrimerosComponent, RouterLink, TarjetaProductoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './favoritos.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './favoritos.component.css'],
})
export class FavoritosComponent {
  private favoritos = inject(FavoritosService);
  private avisos = inject(AvisosService);
  private catalogo = inject(CatalogoService);
  private bolsa = inject(BolsaService);
  private cart = inject(CartService);
  private doc = inject(DOCUMENT);
  private contenido = inject(ContenidoService);
  protected readonly lista = computed(() => this.contenido.seccion('favoritos', 'lista'));
  protected readonly vacio = computed(() => this.contenido.seccion('favoritos', 'vacio'));
  protected readonly productos = this.favoritos.productos;
  /** Los perfumes guardados aparecen cuando responde el servidor: mientras tanto no se dice «vacío». */
  protected readonly esperando = computed(() => !this.productos().length && this.favoritos.pendientes() && this.catalogo.estadoPerfumes() === 'cargando');
  /** Los que todavía no están en la bolsa. */
  private readonly faltan = computed(() => this.productos().filter((v) => !this.bolsa.cantidadDe(v)));
  /** Con más de uno por agregar, y si alguno se puede. */
  protected readonly hayParaBolsa = computed(() => this.faltan().length > 1 && this.faltan().some((v) => !this.porQueNo(v)));
  /** Lo que no entró al tocar «Agregar todos», con su motivo. */
  protected readonly fuera = signal('');

  constructor() { usarSeo('favoritos'); }

  /** A su propio WhatsApp: el enlace no lleva número y la persona elige el chat. */
  private readonly texto = computed(() => listaEnTexto(this.productos(), this.lista().textos, this.doc.baseURI, new Date()));
  protected readonly wa = computed(() => `https://wa.me/?text=${encodeURIComponent(this.texto())}`);
  protected async compartir() {
    const n = this.doc.defaultView?.navigator;
    if (typeof n?.share === 'function') { try { await n.share({ title: this.lista().textos['mensaje_titulo'], text: this.texto() }); } catch { /* cerró el menú de compartir */ } return; }
    try { await n!.clipboard.writeText(this.texto()); this.avisos.mostrar({ ok: true, mensaje: this.lista().textos['copiada'] }); }
    catch { this.avisos.mostrar({ ok: false, mensaje: this.lista().textos['sin_copiar'] }); }
  }

  protected todosABolsa() {
    const no = new Map<string, string[]>();
    const antes = this.faltan(), puestos = antes.filter((v) => !this.porQueNo(v) && this.bolsa.agregar(v).ok).length;
    // El motivo se mira al final: depende de lo que ya quedó en la bolsa.
    for (const v of antes.filter((x) => !this.bolsa.cantidadDe(x))) { const motivo = this.porQueNo(v) || this.t('no_ahora'); no.set(motivo, [...(no.get(motivo) ?? []), v.nombreCorto]); }
    this.fuera.set(no.size ? `${this.t('no_agregados')} ${[...no].map(([motivo, van]) => `${van.join(', ')} (${motivo})`).join('; ')}.` : '');
    if (puestos) this.avisos.mostrar({ ok: true, mensaje: `${plural(puestos, 'producto agregado', 'productos agregados')} a tu bolsa.` }, { texto: 'Ver bolsa', ruta: '/cart' });
  }
  /** '' si se puede agregar ahora. Un pedido lleva perfumes en stock o por encargo, no los dos. */
  private porQueNo(v: VistaProducto): string {
    if (v.accion.tipo === 'consultar') return this.t('no_precio');
    if (v.accion.tipo === 'esperar') return this.t('no_cerrado');
    if (!v.perfume) return v.accion.habilitada ? '' : this.t('no_ahora');
    const op = v.canales.find((c) => c.disponible), lleva = this.cart.catalogType();
    if (!op || !v.accion.habilitada) return this.t('no_ahora');
    if (op.canal === 'CONSOLIDADO') return lleva === 'CONSOLIDADO' ? '' : lleva === 'STOCK' ? this.t('no_encargo_aparte') : this.t('no_encargo').replace('{n}', String(MINIMO_ENCARGO));
    return lleva === 'CONSOLIDADO' ? this.t('no_stock_aparte') : '';
  }
  private t(clave: string) { return this.lista().textos[clave] ?? ''; }
}
