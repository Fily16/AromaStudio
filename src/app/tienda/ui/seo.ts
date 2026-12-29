import { DOCUMENT, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { CatalogoService } from '../nucleo/catalogo.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { PaginaId } from '../nucleo/modelos';

const IMAGEN = 'marca/compartir.jpg';

/**
 * Título, descripción, enlace canónico e imagen para compartir. En el constructor:
 *   usarSeo('producto', () => p()?.nombre ?? '', () => p() && `compartir/${p()!.slug}.jpg`)
 * Si `nombre` da '', la página no existe y se usan los datos de «no encontrada».
 * WhatsApp y las redes no ejecutan la página: para ellas, herramientas/metadatos.mjs escribe lo mismo en el HTML al compilar.
 */
export function usarSeo(pagina: PaginaId, nombre: () => string = () => '', imagen: () => string | null | undefined = () => null): void {
  const contenido = inject(ContenidoService);
  const catalogo = inject(CatalogoService);
  const conNombre = (p: PaginaId) => contenido.tienda().paginas[p].seo.titulo.includes('{nombre}');
  const titulo = inject(Title);
  const meta = inject(Meta);
  const doc = inject(DOCUMENT);
  effect(() => {
    // Mientras llegan los perfumes aún no se sabe si existe: título general, no «no encontrada».
    const quien = nombre();
    const s = contenido.seo(!quien.trim() && conNombre(pagina) && catalogo.cargando() ? 'inicio' : pagina, quien);
    const { origin, pathname } = doc.location;
    const url = origin + pathname;
    titulo.setTitle(s.titulo);
    meta.updateTag({ name: 'description', content: s.descripcion });
    meta.updateTag({ property: 'og:title', content: s.titulo });
    meta.updateTag({ property: 'og:description', content: s.descripcion });
    meta.updateTag({ property: 'og:url', content: url });
    meta.updateTag({ property: 'og:image', content: new URL(imagen() || IMAGEN, doc.baseURI).href });
    let c = doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!c) { c = doc.createElement('link'); c.rel = 'canonical'; doc.head.append(c); }
    c.href = url;
  });
}
