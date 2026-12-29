import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { openWhatsApp, waLink } from '../../../shared/whatsapp.util';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { soles } from '../../nucleo/texto';
import { BotonComponent, ImagenComponent, TonoDirective, usarSeo } from '../../ui';
import { FOTOS } from '../servicio-comun/fotos';
import { foto, txt } from '../servicio-comun/textos';

/**
 * Nosotros: qué vendemos y dónde. Cada afirmación lleva su prueba al lado.
 */
@Component({
  selector: 'n-nosotros',
  imports: [BotonComponent, ImagenComponent, RouterLink, TonoDirective],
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
  protected readonly fotoTrato = computed(() => foto(this.contenido.seccion('nosotros', 'como-trabajamos'), 'trato', null));
  protected readonly wa = waLink('Hola, Nurevia. Tengo una consulta.');

  constructor() {
    usarSeo('nosotros');
    eventoVerPagina('Nosotros');
  }
  protected escribir(ev: Event) { ev.preventDefault(); openWhatsApp('Hola, Nurevia. Tengo una consulta.', { content_name: 'Nosotros' }); }
}
