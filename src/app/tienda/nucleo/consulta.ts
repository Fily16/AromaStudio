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
}
export const DICCIONARIO_VACIO: Diccionario = { sinonimos: [], paginas: [], palabras: new Map() };

/** Una idea que el producto debe cumplir: alguna de sus alternativas, o ser para ese tipo de piel. */
export interface Idea { alternativas: string[][]; piel?: string; /** Viene de un sinónimo: se busca la frase tal cual («marcas» no es «la marca»). */ exacta?: boolean }
export interface Consulta {
  /** Lo escrito, sin tildes y con el tipeo corregido. */
  texto: string;
  ideas: Idea[];
  paginas: DestinoBusqueda[];
  /** Lo que se buscó de verdad, cuando no es lo mismo que se escribió: '«poros» o «sebo»'. '' si es igual. */
  entendido: string;
}

const RELLENO = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'lo', 'para', 'por', 'con', 'y', 'o', 'un', 'una', 'unos', 'unas', 'mi', 'mis', 'me',
  'que', 'en', 'al', 'a', 'hay', 'tienen', 'tienes', 'quiero', 'busco', 'necesito', 'algo', 'es', 'son', 'se', 'su', 'sus',
  // Origen: la gente lo escribe («crema coreana»), pero ninguna ficha lo dice; se ignora para que igual encuentre.
  'coreano', 'coreana', 'coreanos', 'coreanas', 'corea']);
const PIELES: [RegExp, string][] = [
  [/^gras[ao]s?$/, 'grasa'], [/^mixt[ao]s?$/, 'mixta'], [/^normal(es)?$/, 'normal'], [/^sec[ao]s?$/, 'seca'], [/^sensibles?$/, 'sensible'],
];
const tipoDePiel = (t: string) => PIELES.find(([r]) => r.test(t))?.[1];

/** ¿Está `t` en `pajar`? Tolera el plural de quien busca («barras» encuentra «barra», «pieles» encuentra «piel»). */
export function contiene(pajar: string, t: string): boolean {
  return pajar.includes(t) || (t.length > 3 && t.endsWith('s') && pajar.includes(t.slice(0, -1)))
    || (t.length > 5 && t.endsWith('es') && pajar.includes(t.slice(0, -2)));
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

/** Arma el diccionario con lo editable y con las palabras de los productos. */
export function crearDiccionario(sinonimos: Seccion, paginas: Seccion, textos: string[]): Diccionario {
  const palabras = new Map<string, number>();
  for (const t of textos) for (const w of t.split(' ')) if (w.length > 3) palabras.set(w, (palabras.get(w) ?? 0) + 1);
  const d: Diccionario = {
    palabras,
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
  if (t.length < 5 || /\d/.test(t) || !d.palabras.size || RELLENO.has(t) || tipoDePiel(t)) return t;
  let mejor = t, veces = 0;
  for (const [w, n] of d.palabras) {
    if (contiene(w, t)) return t; // existe (o se está terminando de escribir)
    if (n > veces && (aUnError(t, w) || aUnError(raiz(t), w))) { mejor = w; veces = n; }
  }
  return mejor;
}

export function interpretar(texto: string, d: Diccionario = DICCIONARIO_VACIO): Consulta {
  const escritas = palabrasDe(texto);
  const palabras = escritas.map((t) => corregir(t, d));
  const q = palabras.join(' ');
  const dichos: string[] = palabras.filter((t, i) => t !== escritas[i]).map((t) => `«${t}»`);

  // 1. Páginas: por frase completa, o mientras se termina de escribir. Lo que era de la página ya no filtra productos.
  let quedan = [...palabras];
  const paginas = d.paginas.filter((p) => {
    const f = p.frases.find((x) => posicion(palabras, x) >= 0);
    if (f) { const i = posicion(quedan, f); if (i >= 0) quedan.splice(i, f.length); }
    return !!f || (q.length > 2 && p.frases.some((x) => x.join(' ').startsWith(q)));
  });
  if (!quedan.some((t) => !RELLENO.has(t))) quedan = [...palabras];

  // 2. Sinónimos, de la frase más larga a la más corta.
  const ideas: Idea[] = [];
  let ignoradas = 0;
  for (const s of d.sinonimos) {
    const i = posicion(quedan, s.frase);
    if (i < 0) continue;
    quedan.splice(i, s.frase.length, '');
    if (!s.buscar.length) { ignoradas++; continue; }
    ideas.push({ alternativas: s.buscar, exacta: true });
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
    else if (!(conPiel && /^(piel|pieles)$/.test(t))) ideas.push({ alternativas: [[t]] });
  }
  if (!ideas.length) ideas.push(...(ignoradas ? escritas : palabras).map((t) => ({ alternativas: [[t]] })));
  return { texto: q, ideas, paginas, entendido: dichos.join(', ') };
}
