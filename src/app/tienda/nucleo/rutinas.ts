import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, of, timeout } from 'rxjs';
import RUTINAS from '../../../../public/contenido/rutinas.json';
import { DISTRITOS_LIMA } from '../../data/distritos-lima';
import { CatalogoService } from './catalogo.service';
import { envioGratis } from './condiciones.service';
import { EnvioService, PROVINCIA } from './envio.service';
import { Enlace, ProductoBelleza, VistaProducto } from './modelos';
import { NO_SE } from './piel.service';
import { montosEnteros, normalizar, rellenar, soles } from './texto';

/** Una rutina como está escrita en `contenido/rutinas.json`. `para`: exige que sirva a piel sensible o a cualquiera (regalo). */
export interface Rutina {
  slug: string; nombre: string; texto: string; nota: string; para: 'sensible' | 'regalo' | ''; enlace?: Enlace;
  productos: { slug: string; uso: string }[];
}
export interface ContenidoRutinas { seo: { titulo: string; descripcion: string }; textos: Record<string, string>; rutinas: Rutina[]; avisos: string[] }
/** Lista para vender: cada pieza con su precio de hoy. */
export interface RutinaVista extends Omit<Rutina, 'productos'> {
  piezas: { v: VistaProducto; uso: string }[];
  /** La suma de 1 de cada uno, sin descuento. */
  total: number;
  /** Pieles que nombran TODAS sus fichas («todo tipo» las cuenta todas). Vacía si alguna no lo dice. */
  pieles: string[];
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Lee el archivo sin confiar en él: una rutina sin nombre, repetida o que no tenga 2 o 3 productos distintos se omite. */
export function leerRutinas(json: unknown): ContenidoRutinas {
  const j = obj(json), avisos: string[] = [], vistas = new Set<string>(), rutinas: Rutina[] = [];
  for (const x of Array.isArray(j['rutinas']) ? j['rutinas'] : []) {
    const r = obj(x), slug = txt(r['slug']), nombre = txt(r['nombre']);
    if (r['visible'] === false) continue;
    const productos = (Array.isArray(r['productos']) ? r['productos'] : []).map((p) => ({ slug: txt(obj(p)['slug']), uso: txt(obj(p)['uso']) })).filter((p) => p.slug);
    if (!/^[a-z0-9-]+$/.test(slug) || !nombre || vistas.has(slug) || productos.length < 2 || productos.length > 3 || new Set(productos.map((p) => p.slug)).size !== productos.length) {
      avisos.push(`rutina «${slug || nombre || '?'}» omitida: pide nombre, dirección propia y 2 o 3 productos distintos`);
      continue;
    }
    vistas.add(slug);
    const para = txt(r['para']), e = obj(r['enlace']), enlace = { texto: txt(e['texto']), destino: txt(e['destino']) };
    rutinas.push({ slug, nombre, texto: txt(r['texto']), nota: txt(r['nota']), para: para === 'sensible' || para === 'regalo' ? para : '', ...(enlace.texto && enlace.destino.startsWith('/') ? { enlace } : {}), productos });
  }
  const seo = obj(j['seo']);
  return {
    seo: { titulo: txt(seo['titulo']) || 'Rutinas armadas | Nurevia', descripcion: txt(seo['descripcion']) },
    textos: Object.fromEntries(Object.entries(obj(j['textos'])).filter((e): e is [string, string] => typeof e[1] === 'string')), rutinas, avisos,
  };
}

const PIELES = ['grasa', 'mixta', 'normal', 'seca', 'sensible'];
const cubre = (p: ProductoBelleza, piel: string) => p.piel.includes('todo tipo') || p.piel.includes(piel);
export const conRetinoide = (p: ProductoBelleza) => /\bretin(al|ol|oate|yl)/.test(normalizar(`${p.ingredientes.join(' ')} ${p.ingredientesCompletos}`));

/** Por qué esos productos NO pueden ir juntos, según sus fichas; '' si pueden. */
export function motivoIncompatible(productos: ProductoBelleza[], para: Rutina['para']): string {
  const retinoides = productos.filter(conRetinoide).length;
  if (retinoides > 1) return 'lleva dos productos con retinol o retinal';
  if (retinoides && !productos.some((p) => p.paso === 'proteger')) return 'lleva retinol o retinal sin protector solar';
  if (retinoides && para) return `lleva retinol o retinal y es para ${para === 'regalo' ? 'regalar' : 'piel sensible'}`;
  if (para && productos.some((p) => p.avisoSensible)) return 'lleva un producto que la marca pide probar antes';
  if (para === 'sensible' && !productos.every((p) => cubre(p, 'sensible'))) return 'una ficha no indica piel sensible';
  if (para === 'regalo' && !productos.every((p) => p.piel.includes('todo tipo'))) return 'una ficha no es para todo tipo de piel';
  return '';
}

/** Conjuntos de 2 o 3 productos según lo que se busca (`contenido/rutinas.json`). Una rutina incompleta o que sus fichas no permiten, no sale. */
@Injectable({ providedIn: 'root' })
export class RutinasService {
  private catalogo = inject(CatalogoService);
  private envio = inject(EnvioService);
  private readonly leido = signal(leerRutinas(RUTINAS));
  readonly seo = computed(() => this.leido().seo);

  readonly todas = computed<RutinaVista[]>(() => this.leido().rutinas.flatMap(({ productos, ...r }) => {
    const piezas = productos.flatMap(({ slug, uso }) => {
      const v = this.catalogo.bellezaPorSlug(slug);
      return v?.belleza && v.accion.tipo === 'agregar' && v.accion.habilitada && v.precio.valor !== null ? [{ v: v as VistaProducto, uso }] : [];
    });
    const fichas = piezas.map((x) => x.v.belleza!);
    if (piezas.length !== productos.length || motivoIncompatible(fichas, r.para)) return [];
    return [{ ...r, piezas, total: piezas.reduce((x, p) => x + p.v.precio.valor!, 0), pieles: PIELES.filter((x) => fichas.every((p) => cubre(p, x) && !(x === 'sensible' && p.avisoSensible))) }];
  }));

  constructor() {
    const http = inject(HttpClient);
    const pedir = () => http.get<unknown>('contenido/rutinas.json').pipe(timeout(10_000), catchError(() => of(null))).subscribe((j) => {
      const x = leerRutinas(j);
      if (x.avisos.length) console.warn('[rutinas]\n' + x.avisos.join('\n'));
      if (x.rutinas.length && JSON.stringify(x) !== JSON.stringify(this.leido())) this.leido.set(x);
    });
    if (document.readyState === 'complete') pedir(); else addEventListener('load', pedir, { once: true });
  }

  t(clave: string, valores: Record<string, string | number> = {}): string { return montosEnteros(rellenar(this.leido().textos[clave] ?? '', valores)); }

  /** La que va con esa piel: primero la hecha para ella y, después, la de menor precio. Un regalo no es para uno mismo. */
  paraPiel(piel: string | null): RutinaVista | null {
    if (!piel) return null;
    return this.todas().filter((r) => r.para !== 'regalo' && r.pieles.includes(piel) && (piel !== 'sensible' || r.para === 'sensible'))
      .sort((a, b) => +(b.para === piel) - +(a.para === piel) || a.total - b.total)[0] ?? null;
  }
  /** La que va resumida sobre una lista: la más barata para esa piel; en una categoría, la que trae algo de ahí, salvo que lleve retinol o retinal. */
  sobreLista(piel: string | null, categoria = ''): RutinaVista | null {
    if (!piel || piel === NO_SE) return null;
    const suya = categoria ? this.deCategoria(categoria, piel) : null;
    return suya && !suya.piezas.some((x) => conRetinoide(x.v.belleza!)) ? suya : this.paraPiel(piel);
  }
  /** La que lleva ese producto, para su ficha. Un regalo, no: quien mira la ficha ya eligió para quién. */
  deProducto(slug: string, elegida: string | null): RutinaVista | null {
    const piel = elegida === NO_SE ? null : elegida;
    return this.todas().find((r) => r.para !== 'regalo' && r.piezas.some((x) => x.v.belleza!.slug === slug) && (!piel || r.pieles.includes(piel))) ?? null;
  }
  /** La primera que lleva algo de esa categoría; con una piel elegida, que además le sirva. */
  deCategoria(slug: string, elegida: string | null): RutinaVista | null {
    const piel = elegida === NO_SE ? null : elegida;
    return this.todas().find((r) => r.para !== 'regalo' && r.piezas.some((x) => x.v.belleza!.categoria === slug) && (!piel || r.pieles.includes(piel))) ?? null;
  }

  /** Qué pasa con el envío comprando solo esto, con los montos de `envios.json`. */
  fraseEnvio(total: number): string {
    const destino = this.envio.destino(), costo = this.envio.costo();
    if (!destino) {
      const n = DISTRITOS_LIMA.filter((d) => envioGratis(this.envio.costoDe(d), total)).length;
      return n ? this.t('gratis_lima', { n }) : this.t('envio_general');
    }
    if (destino !== PROVINCIA && costo?.gratisDesde) {
      return envioGratis(costo, total) ? this.t('gratis_destino', { destino }) : this.t('falta_destino', { destino, falta: soles(costo.gratisDesde - total) });
    }
    return costo ? this.t('envio_aparte', { rango: this.envio.aprox() + this.envio.rango() }) : '';
  }
}
