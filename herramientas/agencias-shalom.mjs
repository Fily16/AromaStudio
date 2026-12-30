/**
 * Escribe src/app/data/shalom-agencies.ts con la lista pública de shalom.com.pe/agencias.
 *   node herramientas/agencias-shalom.mjs <archivo.json>
 * El archivo es la respuesta de esa página (una lista). Van las que reciben envíos y se muestran en la web; sin teléfonos.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const DEPARTAMENTOS = ['Amazonas', 'Ancash', 'Apurímac', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao', 'Cusco', 'Huancavelica', 'Huánuco', 'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima', 'Loreto', 'Madre de Dios', 'Moquegua', 'Pasco', 'Piura', 'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali'];
const CHICAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'con', 'en', 'a', 'al', 'por', 'para', 'entre', 'una', 'media', 'frente', 'cuadra', 'cuadras', 'cdra', 'cdras', 'costado', 'espaldas']);
const IGUALES = new Set(['CO', 'AA', 'HH', 'BCP', 'BBVA', 'IEP', 'UGEL', 'SENATI', 'SUNAFIL', 'CP', 'PP', 'JJ', 'SMP', 'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX', 'XI', 'XII']);
/** Lo que la lista escribe mal o cortado. */
const ARREGLOS = { 'JOSE CRESPO Y CASTIL': 'JOSE CRESPO Y CASTILLO', 'PUCALLPA YARINACOCHA': 'YARINACOCHA', 'PUCALLPA MANANTAY': 'MANANTAY', 'IQUITOS SAN JUAN BAUTISTA': 'SAN JUAN BAUTISTA', 'CONTRALMIRANTE VILLA': 'CONTRALMIRANTE VILLAR', 'CERCADO LIMA': 'CERCADO DE LIMA', 'PUCALLPA CALLERIA': 'CALLERÍA', 'SAN VICENTE DE CANET': 'SAN VICENTE DE CAÑETE', 'YAURI ( ESPINAR )': 'YAURI', 'BRENA': 'BREÑA', 'LOS BANOS DEL INCA': 'LOS BAÑOS DEL INCA', 'PARINAS': 'PARIÑAS', 'ATE-VITARTE': 'ATE' };

/** Nombres de lugar que la lista escribe siempre sin tilde. */
const CON_TILDE = new Map('Bongará Caravelí Celendín Chepén Convención Ferreñafe Jaén Jazán Morropón Pachacámac Pátapo Perené Sebastián Tumán Echenique Pacanguilla Huaytará Víctor Lurín Rímac Marañón Pucusana Tambogrande Sayán Túcume Mórrope Yonán Elías Soplín Callería Jerusalén Inalámbrica México Joaquín Confederación Circunvalación Túpac Panamá'.toUpperCase().split(' ').map((p) => [p.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), p]));
CON_TILDE.set('OCONA', 'OCOÑA');

const sinTildes = (t) => t.normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC');
const limpio = (t) => (t ?? '').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\bN\?/g, 'N°').replace(/[\s\u00a0]+/g, ' ').replace(/ ([,.])/g, '$1').replace(/[–—]/g, '-').trim();

const todas = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const van = todas.filter((x) => x.web === 1 && x.destino === 1 && x.ter_estado_agente !== '1' && limpio(x.direccion) && !/prueba|por definir/i.test(`${x.nombre} ${x.direccion}`));

/** «CELENDIN» → «CELENDÍN»: la forma con tilde que la propia lista usa más. */
const formas = new Map();
for (const x of van) for (const p of limpio(`${x.lugar_over} ${x.direccion}`).toUpperCase().match(/\p{L}{4,}/gu) ?? []) {
  const k = sinTildes(p), m = formas.get(k) ?? new Map(); m.set(p, (m.get(p) ?? 0) + 1); formas.set(k, m);
}
const conTilde = (p) => CON_TILDE.get(p) ?? [...(formas.get(p) ?? [])].filter(([f]) => f !== p).sort((a, b) => b[1] - a[1])[0]?.[0] ?? p;

function legible(t, tildes = false) {
  const x = limpio(t);
  // Lo que ya viene casi todo en minúsculas se deja como está.
  if (!tildes && (x.match(/\p{Ll}/gu)?.length ?? 0) > x.length * .4) return x;
  let primera = true;
  return x.replace(/[\p{L}\p{N}]+/gu, (p, i) => {
    const arriba = p.toUpperCase(), trasPunto = /[,\-(/] ?$|\. ?$/.test(x.slice(0, i)) && !/cdras?\. $/i.test(x.slice(0, i)), inicio = primera; primera = false;
    if (IGUALES.has(arriba) || (p.length === 1 && x[i + 1] === '.')) return arriba;
    const w = (tildes ? conTilde(arriba) : p).toLowerCase();
    return CHICAS.has(w) && !inicio && !trasPunto ? w : w[0].toUpperCase() + w.slice(1);
  });
}
const lugar = (t) => legible(ARREGLOS[limpio(t).toUpperCase()] ?? t, true);
const nombre = (t) => lugar(limpio(t).replace(/ ?- ?AGENTE$| ?\(NU\)$/i, '')).replace(/\b(Av|Jr|Urb)\.? ([\p{L}\d])/gu, (_, v, l) => `${v}. ${l.toUpperCase()}`);
function direccion(t) {
  const [donde, ...ref] = limpio(t).split(/[\s,.(]*\b(?:referencia|ref)\b[\s:.,(]*/i), seguido = legible(ref.join(', '));
  return [legible(donde).replace(/[\s,-]+$/, ''), seguido && `Ref. ${seguido[0].toUpperCase()}${seguido.slice(1)}`].filter(Boolean).join(', ').replace(/^Ref\. /, '');
}
const departamento = (t) => DEPARTAMENTOS.find((d) => sinTildes(d).toUpperCase() === sinTildes(limpio(t)).toUpperCase()) ?? (() => { throw new Error(`Departamento desconocido: ${t}`); })();

const filas = van.map((x) => ({
  departamento: departamento(x.departamento), provincia: lugar(x.provincia), distrito: lugar(x.zona),
  nombre: nombre(x.lugar_over), direccion: direccion(x.direccion), principal: x.ter_principal === 1,
})).sort((a, b) => a.departamento.localeCompare(b.departamento, 'es') || a.provincia.localeCompare(b.provincia, 'es') || b.principal - a.principal || a.distrito.localeCompare(b.distrito, 'es') || a.nombre.localeCompare(b.nombre, 'es'));
// En el pedido solo queda «Ancash - <nombre>»: si el nombre no dice de qué ciudad es, se le pone delante. «Huaraz: Av. 27 de Noviembre».
const plano = (t) => ` ${sinTildes(t).toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim()} `;
for (const f of filas) {
  if (![f.distrito, f.provincia, 'Pucallpa', 'Quillabamba', 'Cerro de Pasco', 'Pichanaki'].some((l) => plano(f.nombre).includes(plano(l)))) f.nombre = `${f.distrito}: ${f.nombre}`;
}
// «CO» es una sigla interna de Shalom que nadie más entiende: fuera. Donde era lo único que la distinguía, va su calle.
const CALLE = { Abancay: 'Av. Panamericana', Mollendo: 'Mariscal Castilla', Ayacucho: 'Complejo Artesanal', Cajamarca: 'Av. Independencia', Jaén: 'Av. Pakammuros', Amarilis: 'Jr. Los Pinos', Sunampe: 'Panamericana Sur', 'Vista Alegre': 'Panamericana Sur', 'Nuevo Imperial': 'Fundo Santa Adela', Chorrillos: 'Av. Santa Anita', Moyobamba: 'Jr. 20 de Abril', 'Ica Subtanjalla': 'Panamericana Sur', 'San Martín Huacho': 'Prolongación San Martín' };
for (const f of filas) {
  const [antes, despues] = f.nombre.split(/ CO\b(?: - )? ?/);
  if (despues === undefined) continue;
  f.nombre = despues ? `${antes}${antes.includes(':') ? ',' : ':'} ${despues}` : CALLE[antes] ? `${antes}: ${CALLE[antes]}` : antes;
}
// El pedido guarda departamento y nombre: dentro de un departamento no se repiten.
const vistos = new Set();
for (const f of filas) { if (vistos.has(`${f.departamento}|${f.nombre}`)) f.nombre += ` (${f.distrito})`; vistos.add(`${f.departamento}|${f.nombre}`); }
if (vistos.size !== filas.length) throw new Error('Hay nombres repetidos dentro de un departamento.');

const s = JSON.stringify, porLugar = new Map();
for (const f of filas) { const k = s([f.departamento, f.provincia]); porLugar.set(k, [...(porLugar.get(k) ?? []), f]); }
writeFileSync(new URL('../src/app/data/shalom-agencies.ts', import.meta.url), `/** Lo escribe herramientas/agencias-shalom.mjs con la lista pública de shalom.com.pe/agencias. No editar a mano. */
export interface ShalomAgency {
  nombre: string;
  direccion: string;
  departamento: string;
  provincia?: string;
  distrito?: string;
}

/** El Callao va aparte de Lima. */
export const SHALOM_DEPARTMENTS: string[] = ${s(DEPARTAMENTOS.filter((d) => filas.some((f) => f.departamento === d)))};

/** Por departamento y provincia: [distrito, nombre, dirección], la principal primero. */
const LISTA: [departamento: string, provincia: string, agencias: [string, string, string][]][] = [
${[...porLugar].map(([k, l]) => `  [${k.slice(1, -1)}, [\n${l.map((f) => `    ${s([f.distrito, f.nombre, f.direccion])},`).join('\n')}\n  ]],`).join('\n')}
];

export const SHALOM_AGENCIES: ShalomAgency[] = LISTA.flatMap(([departamento, provincia, l]) => l.map(([distrito, nombre, direccion]) => ({ nombre, direccion, departamento, provincia, distrito })));
`);
console.log(`${filas.length} agencias de ${todas.length}, en ${new Set(filas.map((f) => f.departamento)).size} departamentos y ${porLugar.size} provincias.`);
