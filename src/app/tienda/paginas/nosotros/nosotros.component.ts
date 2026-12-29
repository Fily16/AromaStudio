import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { openWhatsApp, waLink } from '../../../shared/whatsapp.util';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { soles } from '../../nucleo/texto';
import { BotonComponent, ImagenComponent, TonoDirective, usarEncabezado, usarSeo } from '../../ui';
import { FOTOS } from '../servicio-comun/fotos';
import { foto, txt } from '../servicio-comun/textos';
import { AperturaComponent } from './apertura.component';

/** La caja real: el respaldo si el contenido no trae otra imagen. */
const CAJA = { src: 'contenido/img/editorial/nosotros-caja.webp', alt: 'La caja de Nurevia, cerrada y abierta, con productos de belleza alrededor', ancho: 2400, alto: 1500, srcMovil: 'contenido/img/editorial/nosotros-caja-v.webp' };

/**
 * Nosotros: la caja se abre y salen las piezas (`n-apertura`). Después, cada afirmación lleva su prueba al lado.
 */
@Component({
  selector: 'n-nosotros',
  imports: [AperturaComponent, BotonComponent, ImagenComponent, RouterLink, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './nosotros.component.html',
  styleUrl: './nosotros.component.css',
})
export class NosotrosComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  protected readonly soles = soles;
  protected readonly txt = txt;

  protected readonly secciones = computed(() => this.contenido.secciones('nosotros'));
  /** La pieza que sirve de prueba: la que más datos trae en su ficha. */
  protected readonly muestra = computed(() => [...this.catalogo.belleza()].sort((a, b) => b.belleza!.datos.length - a.belleza!.datos.length)[0] ?? null);
  protected readonly conPrecio = computed(() => this.catalogo.belleza()[0] ?? null);
  protected readonly fotoLima = computed(() => foto(this.contenido.seccion('nosotros', 'que-hacemos'), 'lima', FOTOS.solLima));
  protected readonly fotoTrato = computed(() => foto(this.contenido.seccion('nosotros', 'como-trabajamos'), 'trato', CAJA));
  protected readonly wa = waLink('Hola, Nurevia. Tengo una consulta.');

  constructor() {
    usarSeo('nosotros');
    usarEncabezado({ tono: '#45A6E0' });
    eventoVerPagina('Nosotros');
  }
  protected escribir(ev: Event) { ev.preventDefault(); openWhatsApp('Hola, Nurevia. Tengo una consulta.', { content_name: 'Nosotros' }); }
}
