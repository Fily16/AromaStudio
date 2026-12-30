import { parseNotes, noteLabel } from '../../components/shared/note-catalog';
import { Consulta, Idea, contiene, cumpleTexto as esta, interpretar } from './consulta';
import { PasoRutina, TipoProducto, VistaProducto, ProductoBelleza } from './modelos';
import { rangoPiel } from './piel.service';
import { aSlug, alternar, leerPrecio, normalizar } from './texto';
import { PASOS } from './validar-contenido';

/** Filtros, orden y dirección de la página del catálogo. Todo puro: fácil de probar. */

export type OrdenCatalogo = 'relevancia' | 'precio-asc' | 'precio-desc' | 'nuevos' | 'nombre';
export const ORDENES: { valor: OrdenCatalogo; texto: string }[] = [
  { valor: 'relevancia', texto: 'Destacados' }, { valor: 'precio-asc', texto: 'Menor precio' }, { valor: 'precio-desc', texto: 'Mayor precio' },
  { valor: 'nuevos', texto: 'Novedades' }, { valor: 'nombre', texto: 'Nombre A-Z' },
];
export type Disponibilidad = 'todas' | 'inmediata' | 'encargo' | 'promos';
export type Genero = 'men' | 'women' | 'unisex';

export interface FiltrosCatalogo {
  texto: string;
  tipo: 'todo' | TipoProducto;
  categorias: string[];
  marcas: string[];
  pasos: PasoRutina[];
  ingredientes: string[];
  texturas: string[];
  /** Solo los que su ficha marca «todo tipo» y sin aviso para piel sensible: para regalar sin saber la piel. No es la piel de quien compra (`PielService`). */
  todaPiel: boolean;
  precioMin: number | null;
  precioMax: number | null;
  disponibilidad: Disponibilidad;
  /** Solo perfumes. */
  genero: Genero | null;
  familias: string[];
  ocasion: 'dia' | 'noche' | 'versatil' | null;
  estaciones: string[];
  nota: string;
  orden: OrdenCatalogo;
}

export const FILTROS_VACIOS: FiltrosCatalogo = {
  texto: '', tipo: 'todo', categorias: [], marcas: [], pasos: [], ingredientes: [], texturas: [], todaPiel: false,
  precioMin: null, precioMax: null, disponibilidad: 'todas', genero: null, familias: [], ocasion: null,
  estaciones: [], nota: '', orden: 'relevancia',
};

/** Filtros que son listas y se marcan/desmarcan. */
export type FiltroLista = 'categorias' | 'marcas' | 'pasos' | 'ingredientes' | 'texturas' | 'familias' | 'estaciones';

export interface VistaIndexada extends VistaProducto {
  /** Textos ya normalizados para buscar. */
  busca: { nombre: string; tipo: string; todo: string };
}

/** 0 = no coincide; más alto = mejor coincidencia: nombre o marca, luego su tipo (categoría, paso, textura) y al final el resto. */
export function coincidencia(v: VistaIndexada, texto: string, consulta: Consulta = interpretar(texto)): number {
  if (!consulta.texto) return 1;
  // La piel sale solo de la ficha; en perfumes esa palabra solo vale si está en el nombre.
  const cumpleIdea = (i: Idea) => (i.piel && v.belleza
    ? v.belleza.piel.includes(i.piel) || v.belleza.piel.includes('todo tipo') : esta(i.piel ? v.busca.nombre : v.busca.todo, i));
  if (!consulta.ideas.every(cumpleIdea)) return 0;
  // «Para piel sensible»: lo que la marca pide probar antes, al final.
  if (v.belleza?.avisoSensible && consulta.ideas.some((i) => i.piel === 'sensible')) return 0.5;
  const q = consulta.texto;
  if (normalizar(v.nombre).startsWith(q) || normalizar(v.marca).startsWith(q)) return 4;
  const otras = consulta.ideas.filter((i) => !i.piel);
  const propia = consulta.ideas.some((i) => i.piel && v.belleza?.piel.includes(i.piel)) ? 0.2 : 0;
  if (otras.every((i) => esta(v.busca.nombre, i))) return 3 + propia;
  return (otras.every((i) => esta(`${v.busca.nombre} ${v.busca.tipo}`, i)) ? 2.5 : 2) + propia;
}
/** Entre los que coinciden igual: primero el que lleva ese ingrediente o es de esa categoría, no el que solo lo tiene en el nombre. */
const deVerdad = (v: VistaIndexada, c: Consulta): number =>
  Number(!!v.belleza && c.ideas.some((i) => !i.piel && esta(normalizar(`${v.belleza!.ingredientes.join(' ')} ${v.belleza!.ingredientesSlugs.join(' ')} ${v.categoriaNombre}`), { ...i, exacta: false })));
/** Perfume que hoy no se puede pedir: después de los que sí, salvo que se haya escrito su nombre. */
const cerrado = (v: VistaIndexada, nota: number): number => (!v.belleza && !v.comprable && nota < 3 ? nota - 2 : nota);

function notasTexto(v: VistaProducto): string {
  const p = v.perfume;
  if (!p) return '';
  const s = [...parseNotes(p.notesTop), ...parseNotes(p.notesMiddle), ...parseNotes(p.notesBase)];
  return normalizar(s.map((n) => `${n.replace(/_/g, ' ')} ${noteLabel(n)}`).join(' '));
}

export const conRetinoide = (p: ProductoBelleza) => /\bretin(al|ol|oate|yl)/.test(normalizar(`${p.ingredientes.join(' ')} ${p.ingredientesCompletos}`));

/** Se regala sin saber la piel de quien recibe: para todo tipo, sin aviso, sin retinol ni retinal, y que no sea «para manchas» o «para arrugas». */
export const regalable = (b: ProductoBelleza): boolean => b.piel.includes('todo tipo') && !b.avisoSensible && !conRetinoide(b)
  && !/\bpara (el |la |los |las )?(poros|manchas|arrugas|lineas|sebo|tono)\b|\bcontrola\b/.test(normalizar(b.paraQueCorto));

/** 0: sirve a cualquier piel. 1: es para algunas, o su ficha no lo dice. 2: lleva retinol, retinal o un aviso de la marca. */
export const rangoRegalo = (b: ProductoBelleza): number => (b.avisoSensible || conRetinoide(b) ? 2 : b.piel.includes('todo tipo') ? 0 : 1);

function cumple(v: VistaIndexada, f: FiltrosCatalogo): boolean {
  if (f.tipo !== 'todo' && v.tipo !== f.tipo) return false;
  if (f.categorias.length && !f.categorias.includes(v.categoria)) return false;
  if (f.marcas.length && !f.marcas.includes(v.marcaSlug)) return false;
  const b = v.belleza, p = v.perfume;
  if (f.pasos.length && !(b && f.pasos.includes(b.paso))) return false;
  if (f.ingredientes.length && !(b && f.ingredientes.some((i) => b.ingredientesSlugs.includes(i)))) return false;
  if (f.texturas.length && !(b && f.texturas.includes(b.textura))) return false;
  if (f.todaPiel && !(b && regalable(b))) return false;
  // El precio que se ve en grande: en belleza, el de 1 unidad.
  const precio = v.precio.valor;
  if (f.precioMin != null && (precio == null || precio < f.precioMin)) return false;
  if (f.precioMax != null && (precio == null || precio > f.precioMax)) return false;
  // «Inmediata» incluye la belleza (está en Lima); «encargo» son los perfumes que NO están en stock.
  if (f.disponibilidad === 'inmediata' && v.estado !== 'inmediata' && v.estado !== 'disponible') return false;
  if (f.disponibilidad === 'encargo' && v.estado !== 'encargo' && v.estado !== 'encargo-cerrado') return false;
  if (f.genero && p?.category !== f.genero) return false;
  if (f.familias.length && !(p?.olfactiveFamily && f.familias.includes(p.olfactiveFamily))) return false;
  if (f.ocasion && p?.occasion !== f.ocasion) return false;
  if (f.estaciones.length && !parseNotes(p?.seasons).some((s) => f.estaciones.includes(s))) return false;
  if (f.nota.trim() && !contiene(notasTexto(v), normalizar(f.nota))) return false;
  return true;
}

/**
 * `consulta`: el texto ya entendido con los sinónimos editables (`CatalogoService.interpretar`).
 * `piel`: solo ordena, y solo en «Destacados» (`PielService`): primero los que le sirven, del más barato al más caro. No esconde nada.
 */
export function filtrar(
  lista: VistaIndexada[], f: FiltrosCatalogo, consulta: Consulta = interpretar(f.texto), piel: string | null = null,
): VistaIndexada[] {
  const hallados = lista
    .map((v, i) => ({ v, i, nota: cumple(v, f) ? coincidencia(v, f.texto, consulta) : 0 }))
    .filter((x) => x.nota > 0)
    .map((x) => (consulta.texto ? { ...x, nota: cerrado(x.v, x.nota) + deVerdad(x.v, consulta) / 10 } : x));
  /** Belleza que se consulta: al final de lo suyo, en cualquier orden, hasta que tenga precio. */
  const sin = (v: VistaProducto) => Number(!!v.belleza && v.precio.valor === null);
  const precio = (v: VistaProducto, vacio: number) => v.precio.valor ?? vacio;
  /** Lo que sirve a esa piel va junto, lo nombre su ficha o sea «para todo tipo»; el resto, después. */
  const grupo = (v: VistaProducto) => { const r = rangoPiel(v.belleza, piel); return r < 2 ? 0 : r; };
  const porPrecio = (v: VistaProducto) => (piel && v.belleza && !f.todaPiel ? v.precio.valor ?? 0 : 0);
  hallados.sort((a, b) => {
    switch (f.orden) {
      case 'precio-asc': return precio(a.v, Infinity) - precio(b.v, Infinity) || a.i - b.i;
      case 'precio-desc': return precio(b.v, -1) - precio(a.v, -1) || a.i - b.i;
      case 'nuevos': return sin(a.v) - sin(b.v) || Number(b.v.esNuevo) - Number(a.v.esNuevo) || a.i - b.i;
      case 'nombre': return sin(a.v) - sin(b.v) || a.v.nombreCorto.localeCompare(b.v.nombreCorto, 'es') || a.i - b.i;
      // La belleza va antes que los perfumes, así que la piel nunca los mezcla.
      default: return b.nota - a.nota || Number(!a.v.belleza) - Number(!b.v.belleza) || sin(a.v) - sin(b.v) || grupo(a.v) - grupo(b.v) || porPrecio(a.v) - porPrecio(b.v) || a.i - b.i;
    }
  });
  const vistas = hallados.map((x) => x.v);
  if (f.orden !== 'relevancia' || f.texto.trim() || !f.todaPiel) return vistas;
  // Para regalar: uno de cada cosa primero, no cuatro protectores seguidos.
  const fin = (v: VistaProducto) => (v.belleza ? sin(v) : 2);
  return alternar(vistas, (v) => v.belleza?.categoria).sort((a, b) => fin(a) - fin(b));
}

export function contarActivos(f: FiltrosCatalogo): number {
  return f.categorias.length + f.marcas.length + f.pasos.length + f.ingredientes.length + f.texturas.length
    + f.familias.length + f.estaciones.length
    + (f.tipo !== 'todo' ? 1 : 0) + (f.todaPiel ? 1 : 0) + (f.precioMin != null || f.precioMax != null ? 1 : 0)
    + (f.disponibilidad !== 'todas' ? 1 : 0) + (f.genero ? 1 : 0) + (f.ocasion ? 1 : 0) + (f.nota.trim() ? 1 : 0);
}

/* ───────────── Dirección de la página ───────────── */

type Parametros = Record<string, string | null | undefined>;
const lista = (v: string | null | undefined): string[] =>
  [...new Set((v ?? '').split(',').map((x) => x.trim()).filter(Boolean))];
const uno = <T extends string>(v: string | null | undefined, validos: readonly T[]): T | null =>
  validos.find((x) => x === v) ?? null;

/** Lee la dirección. Acepta también los enlaces antiguos: `brand`, `category=men|women|unisex` y `family`. */
export function filtrosDesdeUrl(p: Parametros): FiltrosCatalogo {
  const genero = uno(p['genero'] ?? p['category'], ['men', 'women', 'unisex'] as const);
  return {
    texto: p['q'] ?? '',
    tipo: uno(p['tipo'], ['belleza', 'perfume'] as const) ?? 'todo',
    categorias: lista(p['categoria']),
    marcas: [...new Set([...lista(p['marca']), ...(p['brand'] ? [aSlug(p['brand'].split(' - ')[0])] : [])])],
    pasos: lista(p['paso']).filter((x): x is PasoRutina => (PASOS as string[]).includes(x)),
    ingredientes: lista(p['ingrediente']),
    texturas: lista(p['textura']), todaPiel: p['piel'] === 'todo-tipo',
    precioMin: leerPrecio(p['min']), precioMax: leerPrecio(p['max']),
    disponibilidad: uno(p['disponibilidad'], ['inmediata', 'encargo', 'promos'] as const) ?? 'todas',
    genero,
    familias: lista(p['familia'] ?? p['family']),
    ocasion: uno(p['ocasion'], ['dia', 'noche', 'versatil'] as const),
    estaciones: lista(p['estacion']),
    nota: p['nota'] ?? '',
    orden: uno(p['orden'], ['precio-asc', 'precio-desc', 'nuevos', 'nombre'] as const) ?? 'relevancia',
  };
}

/** Solo lo que está activo. Para `router.navigate([], { queryParams })`. */
export function filtrosAUrl(f: FiltrosCatalogo): Record<string, string> {
  const out: Record<string, string> = {};
  const poner = (k: string, v: string | null) => { if (v) out[k] = v; };
  poner('q', f.texto.trim());
  poner('tipo', f.tipo === 'todo' ? null : f.tipo);
  poner('categoria', f.categorias.join(','));
  poner('marca', f.marcas.join(','));
  poner('paso', f.pasos.join(','));
  poner('ingrediente', f.ingredientes.join(','));
  poner('textura', f.texturas.join(','));
  poner('piel', f.todaPiel ? 'todo-tipo' : null);
  poner('min', f.precioMin != null ? String(f.precioMin) : null);
  poner('max', f.precioMax != null ? String(f.precioMax) : null);
  poner('disponibilidad', f.disponibilidad === 'todas' ? null : f.disponibilidad);
  poner('genero', f.genero);
  poner('familia', f.familias.join(','));
  poner('ocasion', f.ocasion);
  poner('estacion', f.estaciones.join(','));
  poner('nota', f.nota.trim());
  poner('orden', f.orden === 'relevancia' ? null : f.orden);
  return out;
}
