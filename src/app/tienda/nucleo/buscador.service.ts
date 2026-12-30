import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { CatalogoService } from './catalogo.service';
import { ContenidoService, resolverEnlace } from './contenido.service';
import { eventoBuscar } from './eventos';
import { Enlace } from './modelos';
import { normalizar, rellenar } from './texto';
import { waLink } from '../../shared/whatsapp.util';

export interface AtajoBusqueda {
  /** 'pagina' = «envío», «precios», «mayorista»…; 'ayuda' = a dónde ir cuando no hay resultados. */
  tipo: 'pagina' | 'categoria' | 'marca' | 'ingrediente' | 'paso' | 'textura' | 'ayuda';
  nombre: string; detalle: string; ruta: string[]; parametros: Record<string, string>; ancla?: string;
}

/** Buscador a pantalla completa: resultados al escribir, sin esperar al servidor. */
@Injectable({ providedIn: 'root' })
export class BuscadorService {
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);

  readonly abierto = signal(false);
  readonly texto = signal('');
  readonly activo = computed(() => normalizar(this.texto()).length >= 2);

  private readonly todos = computed(() => (this.activo() ? this.catalogo.buscar(this.texto()) : []));
  /** Primeros 8; `total` dice cuántos hay en realidad. */
  readonly productos = computed(() => this.todos().slice(0, 8));
  readonly total = computed(() => this.todos().length);
  private readonly consulta = computed(() => this.catalogo.interpretar(this.texto()));
  /** Qué se buscó de verdad cuando no es lo mismo que se escribió («Buscamos «mascarilla».»); '' si no hace falta. */
  readonly aclaracion = computed(() => {
    const terminos = this.activo() && this.total() && !this.aviso() ? this.consulta().entendido : '';
    return terminos ? rellenar(this.seccion().textos['aclaracion'] ?? 'Buscamos {terminos}.', { terminos }) : '';
  });
  private readonly seccion = computed(() => this.contenido.seccion('buscador', 'buscador'));

  /** Páginas cuya palabra se escribió entera («devoluciones»): van arriba de los productos. */
  readonly paginas = computed(() => (this.activo() ? this.consulta().paginas.map((p) => atajoDe('pagina', p.titulo, p.enlace)) : []));
  /** Páginas que quizá se están escribiendo («pro» → «Promociones»): van después de los productos. */
  readonly otrasPaginas = computed(() => (this.activo() ? this.consulta().porEscribir.map((p) => atajoDe('pagina', p.titulo, p.enlace)) : []));
  /** Categorías, marcas, ingredientes, pasos y texturas que coinciden: hasta 3, para que los productos sigan a la vista. */
  readonly sugerencias = computed<AtajoBusqueda[]>(() => {
    if (!this.activo()) return [];
    const { texto: q, ideas } = this.consulta();
    const va = (nombre: string) => normalizar(nombre).split(' ').some((w) => w.startsWith(q)) || (q.length > 3 && normalizar(nombre).includes(q));
    const n = (t: number) => `${t} ${t === 1 ? 'producto' : 'productos'}`;
    const c = this.catalogo;
    // «bloqueador» también ofrece la categoría de los protectores solares.
    const esCategoria = (singular: string) => ideas.length === 1 && ideas[0].alternativas.some((a) => normalizar(singular).endsWith(a.join(' ')));
    return [
      ...c.categorias().filter((x) => va(x.nombre) || esCategoria(x.singular)).map((x) => ({ tipo: 'categoria' as const, nombre: x.nombre, detalle: n(x.total), ruta: ['/categoria', x.slug], parametros: {} })),
      ...c.marcas().filter((x) => va(x.nombre)).map((x) => ({ tipo: 'marca' as const, nombre: x.nombre, detalle: n(x.total), ruta: ['/marca', x.slug], parametros: {} })),
      ...c.ingredientes().filter((x) => va(x.nombre) || x.terminos.some(va)).map((x) => ({ tipo: 'ingrediente' as const, nombre: x.nombre, detalle: n(x.total), ruta: ['/catalogo'], parametros: { ingrediente: x.slug } })),
      ...c.pasos().filter((x) => va(x.nombre)).map((x) => ({ tipo: 'paso' as const, nombre: x.nombre, detalle: n(x.total), ruta: ['/catalogo'], parametros: { paso: x.slug } })),
      ...c.texturas().filter((x) => va(x.nombre)).map((x) => ({ tipo: 'textura' as const, nombre: x.nombre, detalle: n(x.total), ruta: ['/catalogo'], parametros: { textura: x.slug } })),
    ].slice(0, 3);
  });
  /** Todo lo que no es un producto, en el orden en que se ve. */
  private readonly propios = computed(() => [...this.paginas(), ...this.sugerencias(), ...this.otrasPaginas()]);
  /** «No encontramos «perfume dior» tal cual…»: lo que se muestra es lo más cercano, y se dice. */
  readonly aviso = computed(() => (this.activo() && this.total() ? this.catalogo.avisoParecido(this.texto()) : ''));
  readonly sinResultados = computed(() =>
    this.activo() && !this.total() && !this.propios().length && this.catalogo.estadoPerfumes() !== 'cargando');
  /** Lo que coincide; sin resultados, a dónde seguir (catálogo y WhatsApp: `acciones` de la sección «buscador»). */
  readonly atajos = computed<AtajoBusqueda[]>(() => (this.sinResultados()
    ? this.seccion().acciones.filter((a) => a.destino.startsWith('/')).map((a) => atajoDe('ayuda', a.texto, { ...a, texto: '' }))
    : this.propios()));
  /** WhatsApp con lo que buscó ya escrito, para quien quiera preguntarlo directo. */
  readonly whatsapp = computed(() => waLink(rellenar(this.seccion().textos['mensaje'] ?? 'Hola, Nurevia. Busco {texto}.', { texto: this.texto().trim().slice(0, 80) })));

  constructor() {
    // El evento Search sale una vez, cuando la persona deja de escribir (antes salía con cada letra).
    effect((limpiar) => {
      const q = this.texto().trim();
      if (q.length < 3) return;
      const t = setTimeout(() => eventoBuscar(q), 700);
      limpiar(() => clearTimeout(t));
    });
  }

  abrir(): void { this.abierto.set(true); this.catalogo.cargar(); }
  cerrar(): void { this.abierto.set(false); }
  escribir(texto: string): void { this.texto.set(texto); }
  limpiar(): void { this.texto.set(''); }
  /** Para «Ver todos»: /catalogo?q=… */
  parametrosTodos(): Record<string, string> { return { q: this.texto().trim() }; }
}

function atajoDe(tipo: 'pagina' | 'ayuda', nombre: string, enlace: Enlace): AtajoBusqueda {
  const d = resolverEnlace(enlace);
  return { tipo, nombre, detalle: enlace.texto, ruta: [d.ruta], parametros: d.parametros, ...(d.ancla ? { ancla: d.ancla } : {}) };
}
