import { Banner, Product, Promotion } from '../../models/api.models';
import {
  OCCASION_LABEL, SEASON_LABEL, SEASON_ORDER, familyLabel, noteLabel, parseNotes,
} from '../../components/shared/note-catalog';
import { OpcionCanal, Publicacion } from './modelos';

/**
 * Reglas de los perfumes que ya tenía la tienda (catálogo, tarjeta, ficha e inicio), como funciones puras.
 * - Solo se muestran perfumes con precio de encargo (`wholesalePricePen` > 0).
 * - STOCK: necesita unidades en tienda Y `stockPricePen`. Sin mínimo, con tope de stock. No depende del plazo.
 * - CONSOLIDADO: precio `wholesalePricePen`, mínimo 3, solo con el consolidado abierto.
 */

export const MINIMO_ENCARGO = 3;
/** Separación (adelanto) por unidad en encargos. */
export const SEPARACION_POR_UNIDAD = 20;
export const POCAS_UNIDADES = 3;
/** Lo que suma la lista de reventa (Excel/PDF) por perfume. */
export const SUGERIDO_REVENTA = 30;

export const conPrecio = (p: Product): boolean => !!p.wholesalePricePen && p.wholesalePricePen > 0;

/** 'Lattafa - Pride' → 'Lattafa'. */
export const marcaBase = (marca: string | null | undefined): string => (marca || '').split(' - ')[0].trim();

/** Siglas que se quedan en mayúsculas aunque todo el nombre venga gritado. */
const SIGLAS = new Set(['EDP', 'EDT', 'PM', 'AM', 'VIP', 'USA', 'UAE', 'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX', 'XL', 'DNA']);
const capital = (w: string) => w.charAt(0) + w.slice(1).toLowerCase();

/**
 * Nombre del panel, presentable: SOLO para mostrar. Arregla lo inequívocamente roto (paréntesis de más, espacios y
 * mayúsculas sostenidas); no corrige ortografía ni quita nada («tester» se sigue diciendo).
 * Lo que va al backend y al mensaje del pedido usa `Product.name` tal cual.
 */
export function nombreVisible(nombre: string | null | undefined): string {
  const original = (nombre ?? '').replace(/\s+/g, ' ').trim();
  let abiertos = 0;
  let t = [...original.replace(/\({2,}/g, '(').replace(/\){2,}/g, ')')]
    .filter((c) => (c === '(' ? ++abiertos : c === ')' ? abiertos > 0 && abiertos-- : true)).join('');
  if (abiertos) t += ')'.repeat(abiertos);
  t = t.replace(/\(\s+/g, '(').replace(/\s+([),.])/g, '$1').replace(/\(\s*\)/g, '').replace(/\(tester\)/gi, '(tester)').replace(/\s+/g, ' ').trim();
  const fuera = t.replace(/\([^)]*\)/g, '');
  const gritado = /[A-ZÁÉÍÓÚÑ]{4,}/.test(fuera) && fuera === fuera.toUpperCase();
  return (gritado ? t.replace(/[A-ZÁÉÍÓÚÑ]{2,}/g, (w) => (SIGLAS.has(w) ? w : capital(w))) : t) || original;
}
/** 'LATTAFA' → 'Lattafa'. Las siglas de 3 letras o menos se respetan. */
export const marcaVisible = (marca: string | null | undefined): string =>
  marcaBase(marca).replace(/^[A-ZÁÉÍÓÚÑ\s]{4,}$/, (m) => m.replace(/[A-ZÁÉÍÓÚÑ]{2,}/g, capital));

export const generoTexto = (c: string | null | undefined): string =>
  c === 'men' ? 'Para él' : c === 'women' ? 'Para ella' : 'Unisex';

export function puedeStock(p: Product, stock: number): boolean {
  return stock > 0 && !!p.stockPricePen;
}

/** Canales del perfume: primero el que conviene mostrar. Los no disponibles van con `disponible:false`. */
export function opcionesCanal(p: Product, stock: number, encargoAbierto: boolean): OpcionCanal[] {
  const out: OpcionCanal[] = [];
  if (puedeStock(p, stock)) {
    out.push({ canal: 'STOCK', etiqueta: 'Entrega inmediata', precio: p.stockPricePen!, disponible: true, tope: stock, minimo: 1 });
  }
  if (conPrecio(p)) {
    out.push({
      canal: 'CONSOLIDADO', etiqueta: encargoAbierto ? 'Por encargo' : 'Encargo cerrado',
      precio: p.wholesalePricePen!, disponible: encargoAbierto, tope: null, minimo: MINIMO_ENCARGO,
    });
  }
  return out;
}

/**
 * Precio de referencia del perfume, solo si es mayor al que se cobra y lo escribió una persona en el panel (soles
 * enteros). Con decimales lo calculó el servidor solo: nunca se cobró, así que no se muestra como precio anterior.
 */
export function ahorroPerfume(p: Product, precio: number): { antes: number; pct: number } | null {
  const r = p.retailPricePen;
  return r && Number.isInteger(r) && precio > 0 && r > precio ? { antes: r, pct: Math.round((1 - precio / r) * 100) } : null;
}

/** Misma fragancia y marca en otros tamaños (incluye al propio perfume), de menor a mayor. */
export function variantesDe(p: Product, todos: Product[]): Product[] {
  const nombre = p.name.trim().toLowerCase();
  return todos
    .filter((o) => o.brand === p.brand && o.name.trim().toLowerCase() === nombre && o.ml)
    .sort((a, b) => (a.ml || 0) - (b.ml || 0));
}

/** Parecidos por marca o género, sin repetir los que ya recomendó el backend. */
export function similaresDe(p: Product, todos: Product[], yaMostrados: Iterable<number> = [], max = 10): Product[] {
  const fuera = new Set(yaMostrados);
  return todos
    .filter((o) => o.id !== p.id && !fuera.has(o.id) && conPrecio(o) && (o.brand === p.brand || o.category === p.category))
    .slice(0, max);
}

/** Para la ficha de un perfume que ya no existe: destacados y novedades primero. */
export function sugerenciasDe(todos: Product[], max = 10): Product[] {
  const nota = (o: Product) => (o.isHighlighted ? 2 : 0) + (o.isNew ? 1 : 0);
  return todos.filter(conPrecio).sort((a, b) => nota(b) - nota(a)).slice(0, max);
}

/**
 * Selección para piezas destacadas. Mismo criterio que el inicio anterior (nombres pedidos por el negocio,
 * marcados como destacados, nuevos, precio bajo) y ahora primero lo que hoy se puede comprar.
 * `noDestacar` nunca entra.
 */
export function perfumesDestacados(
  todos: Product[],
  op: { noDestacar: number[]; prioridad: string[]; comprable: (p: Product) => boolean; max?: number },
): Product[] {
  const fuera = new Set(op.noDestacar);
  return todos
    .filter((p) => conPrecio(p) && !fuera.has(p.id))
    .map((p) => {
      const texto = `${p.brand} ${p.name}`.toLowerCase();
      const pos = op.prioridad.findIndex((x) => texto.includes(x.toLowerCase()));
      let nota = op.comprable(p) ? 1000 : 0;
      if (pos >= 0) nota += 100 + (op.prioridad.length - pos) * 10;
      if (p.isHighlighted) nota += 50;
      if (p.isNew) nota += 30;
      nota += Math.max(0, 200 - (p.wholesalePricePen ?? 0));
      return { p, nota };
    })
    .sort((a, b) => b.nota - a.nota)
    .slice(0, op.max ?? 12)
    .map((x) => x.p);
}

const MARCAS_GENERICAS = new Set([
  'sin marca', 'diseñador', 'designer', 'eau de parfum', 'citrus notes', 'perfume', 'fragancia', 'fragrance', 'tester',
]);

/** Marcas de perfume presentables (sin genéricas ni códigos), de más a menos productos. */
export function marcasDePerfume(todos: Product[]): { nombre: string; total: number }[] {
  const m = new Map<string, { nombre: string; total: number }>();
  for (const p of todos) {
    if (!conPrecio(p)) continue;
    const nombre = marcaBase(p.brand);
    if (!nombre || /^\d/.test(nombre) || MARCAS_GENERICAS.has(nombre.toLowerCase())) continue;
    const e = m.get(nombre.toLowerCase());
    if (e) e.total++;
    else m.set(nombre.toLowerCase(), { nombre: marcaVisible(nombre), total: 1 });
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
}

export interface PerfilOlfativo {
  salida: { slug: string; nombre: string }[];
  corazon: { slug: string; nombre: string }[];
  fondo: { slug: string; nombre: string }[];
  familia: { slug: string; nombre: string } | null;
  /** Ocasión y estación son sugeridas (derivadas de las notas): la página debe decir «sugerido». */
  ocasion: { slug: string; nombre: string } | null;
  estaciones: { slug: string; nombre: string }[];
  tieneNotas: boolean;
  tienePerfil: boolean;
}

export function perfilOlfativo(p: Product | null): PerfilOlfativo {
  const notas = (csv?: string | null) => parseNotes(csv).map((slug) => ({ slug, nombre: noteLabel(slug) }));
  const salida = notas(p?.notesTop), corazon = notas(p?.notesMiddle), fondo = notas(p?.notesBase);
  const est = new Set(parseNotes(p?.seasons));
  const estaciones = SEASON_ORDER.filter((s) => est.has(s)).map((slug) => ({ slug, nombre: SEASON_LABEL[slug] || slug }));
  const familia = p?.olfactiveFamily ? { slug: p.olfactiveFamily, nombre: familyLabel(p.olfactiveFamily) } : null;
  const ocasion = p?.occasion ? { slug: p.occasion, nombre: OCCASION_LABEL[p.occasion] || p.occasion } : null;
  return {
    salida, corazon, fondo, familia, ocasion, estaciones,
    tieneNotas: salida.length + corazon.length + fondo.length > 0,
    tienePerfil: !!familia || !!ocasion || estaciones.length > 0,
  };
}

/** Promociones reales + banners del panel, en ese orden. */
export function publicaciones(promos: Promotion[], banners: Banner[]): Publicacion[] {
  return [
    ...promos.map((promo) => ({ tipo: 'promo' as const, promo })),
    ...banners.map((banner) => ({ tipo: 'banner' as const, banner })),
  ];
}

export interface DestinoBanner {
  ruta: (string | number)[];
  parametros: Record<string, string>;
  /** Enlace externo: abrir en pestaña nueva. */
  externo?: string;
}

/** A dónde lleva un banner del panel según su `linkType`. */
export function destinoBanner(b: Banner): DestinoBanner {
  const catalogo = (parametros: Record<string, string> = {}): DestinoBanner => ({ ruta: ['/catalogo'], parametros });
  switch (b.linkType) {
    case 'product': return { ruta: ['/producto', b.linkValue], parametros: {} };
    case 'brand': return catalogo({ brand: b.linkValue });
    case 'category': return b.linkValue && b.linkValue !== 'all' ? catalogo({ category: b.linkValue }) : catalogo();
    case 'search': return catalogo({ q: b.linkValue });
    case 'url': return /^https?:\/\//i.test(b.linkValue || '') ? { ...catalogo(), externo: b.linkValue } : catalogo();
    default: return catalogo();
  }
}

export const promoAgotada = (p: Promotion | null): boolean => !p || (p.stockQty ?? 0) <= 0 || !p.active;
export const imagenPromo = (p: Promotion): string | null => p.imageData || p.imageUrl;
