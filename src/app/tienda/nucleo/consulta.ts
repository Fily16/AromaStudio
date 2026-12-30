import { Enlace, Seccion } from './modelos';
import { normalizar } from './texto';

/**
 * Entiende lo que la persona escribe en el buscador. Todo puro y sin inventar: los sinónimos y las páginas
 * se editan en `tienda.json → paginas.buscador` (secciones «sinonimos» y «paginas»), y el tipo de piel solo
 * cuenta si la ficha del producto lo dice.
 */

export interface DestinoBusqueda { titulo: string; enlace: Enlace; frases: string[][] }
export interface Diccionario {
  /** `buscar` = alternativas (cada una, sus palabras); vacío = palabra que se ignora. */
  sinonimos: { frase: string[]; buscar: string[][]; dicho: string }[];
  paginas: DestinoBusqueda[];
  /** Palabras de los productos y cuántas veces salen: sirve para corregir errores de tipeo. */
  palabras: Map<string, number>;
  /** Solo las que están en algún producto. */
  deProductos: Set<string>;
}
export const DICCIONARIO_VACIO: Diccionario = { sinonimos: [], paginas: [], palabras: new Map(), deProductos: new Set() };

/** Una idea que el producto debe cumplir: alguna de sus alternativas, o ser para ese tipo de piel. */
export interface Idea { alternativas: string[][]; piel?: string; /** Viene de un sinónimo: se busca la frase tal cual («marcas» no es «la marca»). */ exacta?: boolean }
export interface Consulta {
  /** Lo escrito, sin tildes y con el tipeo corregido. */
  texto: string;
  ideas: Idea[];
  /** Páginas cuya palabra se escribió entera: van primero. */
  paginas: DestinoBusqueda[];
  /** Páginas que recién se están escribiendo («pro» → «Promociones»): van después de los productos. */
  porEscribir: DestinoBusqueda[];
  /** Nada cumplía todo lo escrito y se dejó lo más cercano: hay que decirlo. Lo decide el catálogo. */
  parecido?: boolean;
  /** Lo que se buscó de verdad, cuando no es lo mismo que se escribió: '«poros» o «sebo»'. '' si es igual. */
  entendido: string;
}

const RELLENO = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'lo', 'para', 'por', 'con', 'y', 'o', 'un', 'una', 'unos', 'unas', 'mi', 'mis', 'me',
  'que', 'en', 'al', 'a', 'hay', 'tienen', 'tienes', 'quiero', 'busco', 'necesito', 'algo', 'es', 'son', 'se', 'su', 'sus',
  // Origen: la gente lo escribe («crema coreana»), pero ninguna ficha lo dice; se ignora para que igual encuentre.
  'coreano', 'coreana', 'coreanos', 'coreanas', 'corea']);
/** Palabras bien escritas que no vendemos y se parecen a otra: no se corrigen («cuerpo» no es «cuero», «manos» no es «paños»). */
const SIN_CORREGIR = new Set(['cuerpo', 'barba', 'barbas', 'manos', 'cejas', 'marcos']);
const PIELES: [RegExp, string][] = [
  [/^gras[ao]s?$/, 'grasa'], [/^mixt[ao]s?$/, 'mixta'], [/^normal(es)?$/, 'normal'], [/^sec[ao]s?$/, 'seca'], [/^sensibles?$/, 'sensible'],
];
const tipoDePiel = (t: string) => PIELES.find(([r]) => r.test(t))?.[1];

/** Hasta 4 letras, solo al empezar una palabra: «pera» no es «recupera». El número pegado sí cuenta («1004» en «skin1004»). */
function esta(pajar: string, t: string): boolean {
  if (t.length > 4) return pajar.includes(t);
  for (let i = pajar.indexOf(t); i >= 0; i = pajar.indexOf(t, i + 1)) if (!letra(pajar[i - 1]) || /\d/.test(pajar[i - 1]) !== /\d/.test(t[0])) return true;
  return false;
}
/** ¿Está `t` en `pajar`? Tolera el plural de quien busca («barras» encuentra «barra», «pieles» encuentra «piel»). */
export function contiene(pajar: string, t: string): boolean {
  return esta(pajar, t) || (t.length > 3 && t.endsWith('s') && esta(pajar, t.slice(0, -1)))
    || (t.length > 5 && t.endsWith('es') && esta(pajar, t.slice(0, -2)));
}
const letra = (c: string | undefined) => !!c && /[a-z0-9]/.test(c);
/** La frase completa, sin que sea un pedazo de otra palabra. */
function contieneFrase(pajar: string, frase: string): boolean {
  for (let i = pajar.indexOf(frase); i >= 0; i = pajar.indexOf(frase, i + 1)) if (!letra(pajar[i - 1]) && !letra(pajar[i + frase.length])) return true;
  return false;
}
/** ¿El texto cumple la idea con alguna de sus alternativas? */
export const cumpleTexto = (pajar: string, i: Idea): boolean =>
  i.alternativas.some((a) => (i.exacta ? contieneFrase(pajar, a.join(' ')) : a.every((t) => contiene(pajar, t))));
const raiz = (t: string) => (t.length > 5 && /[^aeiou]es$/.test(t) ? t.slice(0, -2) : t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t);
const palabrasDe = (t: string) => normalizar(t).split(' ').filter(Boolean);
const frasesDe = (t: string, sep: RegExp) => t.split(sep).map(palabrasDe).filter((f) => f.length);

/** Posición de la frase dentro de las palabras escritas (con singular o plural), o -1. */
function posicion(palabras: string[], frase: string[]): number {
  for (let i = 0; i + frase.length <= palabras.length; i++) if (frase.every((f, j) => raiz(palabras[i + j]) === raiz(f))) return i;
  return -1;
}

/** ¿Se diferencian en un solo cambio? (una letra de más, de menos, cambiada, o dos vecinas al revés). */
export function aUnError(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const resto = (x: string, n: number) => x.slice(i + n);
  return a.length === b.length
    ? resto(a, 1) === resto(b, 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && resto(a, 2) === resto(b, 2))
    : a.length > b.length ? resto(a, 1) === resto(b, 0) : resto(a, 0) === resto(b, 1);
}

/** Cómo suena: junta lo que se escribe distinto y se dice igual («blokeador», «mascariya», «sentella»). */
export const suena = (t: string): string => t.replace(/ph/g, 'f').replace(/ll|y/g, 'i').replace(/qu(?=[ei])/g, 'k').replace(/c(?=[ei])|z/g, 's')
  .replace(/c(?!h)/g, 'k').replace(/g(?=[ei])/g, 'j').replace(/v/g, 'b').replace(/(?<!c)h/g, '').replace(/(.)\1+/g, '$1');

/** Palabras largas: hasta dos errores (desde 9 letras) o las mismas letras en otro orden (desde 7: «nianacimida»). Siempre empiezan igual. */
export function aDosErrores(a: string, b: string): boolean {
  if (a === b || a[0] !== b[0]) return false;
  const orden = (x: string) => [...x].sort().join('');
  if (a.length > 6 && a.length === b.length && a[1] === b[1] && a.at(-1) === b.at(-1) && orden(a) === orden(b)) return true;
  if (Math.min(a.length, b.length) < 9 || Math.abs(a.length - b.length) > 2) return false;
  let antes: number[] = [], fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) {
      nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) nueva[j] = Math.min(nueva[j], antes[j - 2] + 1);
    }
    antes = fila; fila = nueva;
  }
  return fila[b.length] <= 2;
}

/** Parte el nombre en lo de antes, lo ya escrito y lo que falta («Pro» + «tección solar»). null si no lo está escribiendo. */
export function loQueFalta(nombre: string, escrito: string): [string, string, string] | null {
  const q = normalizar(escrito);
  for (let i = 0; q && i < nombre.length; i++) {
    if (letra(normalizar(nombre[i - 1])) || !letra(normalizar(nombre[i]))) continue;
    for (let j = i + 1; j <= nombre.length; j++) if (normalizar(nombre.slice(i, j)) === q) return [nombre.slice(0, i), nombre.slice(i, j), nombre.slice(j)];
  }
  return null;
}

/** Arma el diccionario con lo editable y con las palabras de los productos. */
export function crearDiccionario(sinonimos: Seccion, paginas: Seccion, textos: string[]): Diccionario {
  const palabras = new Map<string, number>();
  for (const t of textos) for (const w of t.split(' ')) if (w.length > 3) palabras.set(w, (palabras.get(w) ?? 0) + 1);
  const d: Diccionario = {
    palabras, deProductos: new Set(palabras.keys()),
    sinonimos: !sinonimos.visible ? [] : sinonimos.items.flatMap((i) => {
      const dichos = i.texto.split('|').map((x) => x.trim()).filter(Boolean);
      return frasesDe(i.titulo, /,/).map((frase) => ({ frase, buscar: dichos.map(palabrasDe), dicho: dichos.map((x) => `«${x}»`).join(' o ') }));
    }).sort((a, b) => b.frase.length - a.frase.length),
    paginas: !paginas.visible ? [] : paginas.items.filter((i) => i.enlace?.destino.startsWith('/'))
      .map((i) => ({ titulo: i.titulo, enlace: i.enlace!, frases: frasesDe(i.texto, /,/).sort((a, b) => b.length - a.length) })),
  };
  // Las palabras propias del buscador también se corrigen («enbio» → «envio») y pesan más que las de los productos.
  for (const f of [...d.sinonimos.map((s) => s.frase), ...d.paginas.flatMap((p) => p.frases)]) for (const w of f) if (w.length > 3) palabras.set(w, (palabras.get(w) ?? 0) + 1000);
  return d;
}

function corregir(t: string, d: Diccionario): string {
  if (t.length < 5 || /\d/.test(t) || !d.palabras.size || RELLENO.has(t) || SIN_CORREGIR.has(t) || tipoDePiel(t)) return t;
  let mejor = t, veces = 0, nivel = 4;
  const s = suena(t), r = raiz(t), sr = suena(r);
  for (const [w, n] of d.palabras) {
    if (contiene(w, t)) return t; // existe (o se está terminando de escribir)
    // Gana lo más cercano: suena igual, un error, dos errores. A igual cercanía, la palabra más usada.
    const sw = suena(w), v = sw === s || sw === sr ? 1 : aUnError(t, w) || aUnError(r, w) ? 2 : aDosErrores(t, w) || aDosErrores(r, w) ? 3 : 4;
    if (v < nivel || (v === nivel && v < 4 && n > veces)) { mejor = w; veces = n; nivel = v; }
  }
  return mejor;
}
/** «9pm» es «9 pm», salvo que alguna ficha lo escriba junto («spf50»). */
const separar = (t: string, d: Diccionario): string[] => {
  const m = /^(\d+)([a-z]+)$|^([a-z]+)(\d+)$/.exec(t);
  return m && d.palabras.size && ![...d.palabras.keys()].some((w) => w.includes(t)) ? [m[1] ?? m[3], m[2] ?? m[4]] : [t];
};

export function interpretar(texto: string, d: Diccionario = DICCIONARIO_VACIO): Consulta {
  const escritas = palabrasDe(texto).flatMap((t) => separar(t, d));
  const palabras = escritas.map((t) => corregir(t, d));
  const q = palabras.join(' ');
  const dichos: string[] = palabras.filter((t, i) => t !== escritas[i]).map((t) => `«${t}»`);

  // 1. Páginas: por frase completa, o mientras se termina de escribir. Lo que era de la página ya no filtra productos.
  let quedan = [...palabras];
  const dichas = d.paginas.map((p) => ({ p, f: p.frases.find((x) => posicion(palabras, x) >= 0) }));
  for (const { f } of dichas) if (f) { const i = posicion(quedan, f); if (i >= 0) quedan.splice(i, f.length); }
  // Primero la que reconoce más de lo escrito: «cuánto cuesta el envío» es de envíos antes que de precios.
  const paginas = dichas.filter((x) => x.f).sort((a, b) => b.f!.length - a.f!.length).map((x) => x.p);
  const porEscribir = q.length < 3 ? [] : dichas.filter((x) => !x.f && x.p.frases.some((y) => y.join(' ').startsWith(q))).map((x) => x.p);
  if (!quedan.some((t) => !RELLENO.has(t))) quedan = [...palabras];

  // 2. Sinónimos, de la frase más larga a la más corta.
  const ideas: Idea[] = [];
  let ignoradas = 0;
  for (const s of d.sinonimos) {
    const i = posicion(quedan, s.frase);
    if (i < 0) continue;
    const dijo = quedan.splice(i, s.frase.length, '').join(' ');
    if (!s.buscar.length) { ignoradas++; continue; }
    ideas.push({ alternativas: s.buscar, exacta: true });
    if (s.buscar.length === 1 && s.buscar[0].join(' ') === dijo) continue; // «mujer» es «mujer»: no hay nada que aclarar
    // La corrección del tipeo ya queda dicha por el sinónimo.
    for (const w of s.frase) { const k = dichos.indexOf(`«${w}»`); if (k >= 0) dichos.splice(k, 1); }
    dichos.push(s.dicho);
  }

  // 3. Tipo de piel y resto de palabras.
  const utiles = quedan.filter((t) => t && !RELLENO.has(t));
  const conPiel = utiles.some(tipoDePiel);
  for (const t of utiles) {
    const piel = tipoDePiel(t);
    if (piel) ideas.push({ alternativas: [[t]], piel });
    else if (!(conPiel && /^(piel|pieles)$/.test(t))) {
      // Palabra corta que existe tal cual: esa y no otra que empiece igual («coco» no es «cocoa»).
      ideas.push(t.length === 4 && d.deProductos.has(t) ? { alternativas: [[t], [`${t}s`], [`${t}es`]], exacta: true } : { alternativas: [[t]] });
    }
  }
  if (!ideas.length) ideas.push(...(ignoradas ? escritas : palabras).map((t) => ({ alternativas: [[t]] })));
  return { texto: q, ideas, paginas, porEscribir, entendido: dichos.join(', ') };
}
