import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, forkJoin, map, of, retry, timeout } from 'rxjs';
import { waLink } from '../../shared/whatsapp.util';
import { Enlace, PaginaId, Palanca, ProductoBelleza, Seccion, ContenidoTienda } from './modelos';
import { leerBelleza, leerTienda, seccionVacia } from './validar-contenido';
import { CostosEnvioService, montosDeEnvio } from './costos-envio';
import { rellenar } from './texto';
// Copia de los mismos archivos hecha al compilar: la tienda pinta al instante y sirve de respaldo.
import BELLEZA_COMPILADA from '../../../../public/contenido/belleza.json';
import TIENDA_COMPILADA from '../../../../public/contenido/tienda.json';

const compilada = leerTienda(TIENDA_COMPILADA).tienda;
const bellezaCompilada = leerBelleza(BELLEZA_COMPILADA).productos;

/** Cómo pintar un enlace editable: por el router o como <a href>. */
export interface DestinoEnlace {
  interna: boolean;
  ruta: string;
  parametros: Record<string, string>;
  ancla?: string;
  href: string;
}

/** Con qué arranca la tienda antes de leer la publicada. Las pruebas ponen aquí la suya, con los interruptores apagados. */
export const TIENDA_INICIAL = new InjectionToken<ContenidoTienda>('tienda inicial', { providedIn: 'root', factory: () => compilada });

/**
 * Textos, imágenes y productos de belleza editables sin tocar código (`public/contenido/*.json`).
 * Arranca con la copia compilada y la reemplaza por la publicada si es distinta y válida.
 */
@Injectable({ providedIn: 'root' })
export class ContenidoService {
  private http = inject(HttpClient);

  private readonly cruda = signal(inject(TIENDA_INICIAL));
  private costos = inject(CostosEnvioService).costos;
  /** Con los montos de `envios.json` en su lugar: «{envio_lima}» en los textos. */
  readonly tienda = computed(() => this.conMontos(conPalancas(this.cruda())));
  private readonly respaldo = computed(() => this.conMontos(conPalancas({ ...compilada, palancas: this.cruda().palancas })));
  private readonly todos = signal<ProductoBelleza[]>(bellezaCompilada);
  /** 'respaldo' = no se pudo leer alguno de los archivos publicados y se usa la copia compilada. */
  readonly estado = signal<'cargando' | 'listo' | 'respaldo'>('cargando');
  readonly avisos = signal<string[]>([]);

  /** Productos de belleza visibles, en su orden. */
  readonly belleza = computed(() => this.todos().filter((p) => p.visible));
  private readonly porSlug = computed(() => new Map(this.belleza().map((p) => [p.slug, p])));

  constructor() {
    // La copia compilada ya sirve para pintar: la publicada se pide cuando la página terminó de cargar, para no frenarla.
    if (document.readyState === 'complete') this.recargar();
    else addEventListener('load', () => this.recargar(), { once: true });
  }

  recargar(): void {
    const leer = (archivo: string) =>
      this.http.get<unknown>(`contenido/${archivo}`).pipe(
        timeout(10_000), retry(1), map((json) => ({ json, ok: true })), catchError(() => of({ json: null, ok: false })),
      );
    forkJoin({ tienda: leer('tienda.json'), belleza: leer('belleza.json') }).subscribe(({ tienda, belleza }) => {
      const avisos: string[] = [];
      let completo = true;
      if (tienda.ok) {
        const r = leerTienda(tienda.json, compilada);
        avisos.push(...r.avisos);
        if (JSON.stringify(r.tienda) !== JSON.stringify(this.cruda())) this.cruda.set(r.tienda);
      } else { completo = false; avisos.push('No se pudo leer tienda.json: se usa la copia compilada'); }
      const b = belleza.ok ? leerBelleza(belleza.json) : null;
      if (b?.productos.length) {
        avisos.push(...b.avisos);
        if (JSON.stringify(b.productos) !== JSON.stringify(this.todos())) this.todos.set(b.productos);
      } else { completo = false; avisos.push('No se pudo leer belleza.json: se usa la copia compilada'); }
      this.avisos.set(avisos);
      this.estado.set(completo ? 'listo' : 'respaldo');
      if (avisos.length) console.warn('[contenido]\n' + avisos.join('\n'));
    });
  }

  private conMontos(t: ContenidoTienda): ContenidoTienda {
    const montos = montosDeEnvio(this.costos(), { ...compilada.textos, ...t.textos });
    const poner = (v: unknown): unknown => typeof v === 'string' ? (v.includes('{envio_') ? rellenar(v, montos) : v) : Array.isArray(v) ? v.map(poner) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, poner(x)])) : v;
    return poner(t) as ContenidoTienda;
  }

  producto(slug: string | null | undefined): ProductoBelleza | null {
    return this.porSlug().get(slug ?? '') ?? null;
  }

  /** Secciones visibles de una página, en el orden del JSON. */
  secciones(pagina: PaginaId): Seccion[] {
    return this.tienda().paginas[pagina].secciones.filter((s) => s.visible);
  }

  /** Una sección aunque esté oculta o falte (nunca null: si no existe, viene vacía con visible:false). */
  seccion(pagina: PaginaId, id: string): Seccion {
    return this.tienda().paginas[pagina].secciones.find((s) => s.id === id)
      ?? this.respaldo().paginas[pagina].secciones.find((s) => s.id === id)
      ?? seccionVacia(id);
  }

  /** Texto común ('agregar_caja'). `respaldo` se usa si la clave no existe. */
  t(clave: string, respaldo = '', valores: Record<string, string | number> = {}): string {
    return rellenar(this.tienda().textos[clave] ?? this.respaldo().textos[clave] ?? respaldo, valores);
  }

  /** Título y descripción de la página para el navegador; `nombre` rellena '{nombre}' (sin él, los de «no encontrada»). */
  seo(pagina: PaginaId, nombre = ''): { titulo: string; descripcion: string } {
    const s = this.tienda().paginas[pagina].seo;
    // Página con nombre propio pero sin nombre: el producto, la marca… no existe.
    if (!nombre.trim() && s.titulo.includes('{nombre}')) return this.tienda().paginas['no-encontrada'].seo;
    return { titulo: rellenar(s.titulo, { nombre }), descripcion: rellenar(s.descripcion, { nombre }) };
  }

  /** Si ese cambio está prendido. (tienda.json → palancas) */
  palanca(id: Palanca): boolean { return this.tienda().palancas[id]; }

  destino(enlace: Enlace): DestinoEnlace {
    return resolverEnlace(enlace);
  }
}

/** Los textos con las palancas prendidas en su lugar. Sin ninguna, el mismo objeto. */
export function conPalancas(t: ContenidoTienda): ContenidoTienda {
  const van = (Object.keys(t.palancas) as Palanca[]).filter((k) => t.palancas[k]).flatMap((k) => t.siPalanca[k] ?? []);
  if (!van.length) return t;
  // De la frase más larga a la más corta: una puede estar dentro de otra.
  const largas = (de: 'frases' | 'ayuda') => van.flatMap((x) => Object.entries(x[de])).sort((a, b) => b[0].length - a[0].length);
  const poner = (v: unknown, frases: [string, string][]): unknown => typeof v === 'string' ? frases.reduce((s, [a, b]) => s.replaceAll(a, b), v) : Array.isArray(v) ? v.map((x) => poner(x, frases)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, poner(x, frases)])) : v;
  const { siPalanca, ...resto } = t, suya = largas('ayuda');
  const r = poner({ ...resto, preguntasFrecuentes: poner(t.preguntasFrecuentes, suya), paginas: { ...t.paginas, ayuda: poner(t.paginas['ayuda'], suya) } }, largas('frases')) as Omit<ContenidoTienda, 'siPalanca'>;
  return { ...r, siPalanca, textos: Object.assign({}, r.textos, ...van.map((x) => x.textos)) };
}

/** Traduce un destino editable. Solo acepta rutas internas, https, mailto/tel y 'whatsapp'. */
export function resolverEnlace(enlace: Enlace): DestinoEnlace {
  const d = enlace.destino.trim();
  if (d === 'whatsapp') return { interna: false, ruta: '', parametros: {}, href: waLink(enlace.mensaje) };
  if (/^(https:\/\/|mailto:|tel:)/i.test(d)) return { interna: false, ruta: '', parametros: {}, href: d };
  if (!d.startsWith('/') || d.startsWith('//')) return { interna: true, ruta: '/', parametros: {}, href: '/' };
  const [sinAncla, ancla] = d.split('#');
  const [ruta, consulta] = sinAncla.split('?');
  const parametros = Object.fromEntries(new URLSearchParams(consulta ?? ''));
  return { interna: true, ruta: ruta || '/', parametros, href: d, ...(ancla ? { ancla } : {}) };
}
