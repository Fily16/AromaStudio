import { Injectable, computed, inject } from '@angular/core';
import { ConsolidadoStateService } from '../../services/consolidado-state.service';
import { cdnImage } from '../../shared/img.util';
import { CatalogoService } from './catalogo.service';
import { ContenidoService } from './contenido.service';
import { ImagenEditable } from './modelos';
import { destinoBanner, promoAgotada } from './perfumes';
import { PerfumesService } from './perfumes.service';
import { plural, soles } from './texto';

export interface AvisoConsolidado {
  /** 'cierra' = se puede encargar y hay fecha de cierre · 'abre' = todavía no, pero ya tiene fecha. */
  tipo: 'cierra' | 'abre';
  /** «El pedido de perfumes cierra en». Va junto al plazo. */
  titulo: string;
  /** Milisegundos que faltan, según la hora del servidor. Pintarlo con `plazoCorto()` o `partesDe()` de `ui`. */
  faltaMs: number;
  /** Textos e imagen que se escriben en el panel; '' si no hay. */
  nombre: string;
  descripcion: string;
  imagen: string;
}

export interface AvisoPromocion {
  clave: string;
  tipo: 'pack' | 'banner';
  titulo: string;
  detalle: string;
  /** Texto del enlace. */
  accion: string;
  /** Banner del panel: mostrarlo entero, suele llevar texto. '' en los packs. */
  banner: string;
  /** Fotos de los perfumes del pack; [] en los banners. */
  fotos: ImagenEditable[];
  /** `externo` (con target="_blank") o, si no hay, `ruta` + `parametros`. */
  enlace: { ruta: (string | number)[]; parametros: Record<string, string>; externo?: string };
}

/**
 * Lo que antes salía en ventanas que se abrían solas (cierre del consolidado, packs y banners del panel), como datos
 * para una franja o un bloque dentro de Perfumes. Nada de aquí abre nada ni recuerda si ya se vio.
 */
@Injectable({ providedIn: 'root' })
export class AvisosPerfumesService {
  private estado = inject(ConsolidadoStateService);
  private datos = inject(PerfumesService);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);

  private readonly textos = computed(() => this.contenido.seccion('catalogo', 'perfumes').textos);

  /** null si no hay un cierre ni una apertura con fecha real. */
  readonly consolidado = computed<AvisoConsolidado | null>(() => {
    const modo = this.estado.announcement(), s = this.estado.state();
    if (!modo || !s) return null;
    const abre = modo === 'opens', t = this.textos();
    return {
      tipo: abre ? 'abre' : 'cierra',
      titulo: abre ? t['abre_en'] || 'El pedido de perfumes abre en'
        : s.extended ? t['cierra_ampliado'] || 'Ampliamos el plazo. El pedido de perfumes cierra en' : t['cierra_en'] || 'El pedido de perfumes cierra en',
      faltaMs: (abre ? this.estado.remainingToOpenMs() : this.estado.remainingMs()) ?? 0,
      nombre: s.title ?? '', descripcion: s.description ?? '', imagen: this.estado.imageUrl() ?? '',
    };
  });

  /** Packs con stock y banners de promoción del panel, en su orden. */
  readonly promociones = computed<AvisoPromocion[]>(() => this.datos.publicaciones().filter((p) => p.tipo === 'banner' || !promoAgotada(p.promo)).map((p, i): AvisoPromocion => {
    if (p.tipo === 'promo') {
      const { id, name, pricePen, items } = p.promo;
      return {
        clave: `pack:${id}`, tipo: 'pack', titulo: name, detalle: `Pack de ${plural(items.length, 'perfume', 'perfumes')}, ${soles(pricePen)}`,
        accion: 'Ver el pack', banner: '', fotos: this.catalogo.fotosPack(p.promo).slice(0, 4), enlace: { ruta: ['/promocion', id], parametros: {} },
      };
    }
    const { imageUrl, title, subtitle, ctaText } = p.banner;
    return {
      clave: `banner:${i}`, tipo: 'banner', titulo: title || 'Promoción', detalle: subtitle ?? '', accion: ctaText || 'Ver promoción',
      banner: imageUrl ? cdnImage(imageUrl, 900) : '', fotos: [], enlace: destinoBanner(p.banner),
    };
  }));

  /** Pide los datos (una sola descarga compartida). Llamarlo en las páginas de perfumes. */
  cargar(): void { this.datos.cargar(); }
}
