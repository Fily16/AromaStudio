import { ShalomAgency } from '../../data/shalom-agencies';

/**
 * Buscar una agencia Shalom por como la gente llama a su ciudad: su distrito, su provincia, su departamento o el nombre
 * común («Pucallpa» figura como Callería, en Coronel Portillo). Sin tildes y con hasta una letra equivocada.
 */

/** Ciudades que no se llaman como su distrito ni su provincia, o que son más que su distrito → [provincia, distrito que va primero]. */
const LUGARES: Record<string, readonly [provincia: string, distrito?: string]> = {
  Pucallpa: ['Coronel Portillo', 'Callería'], 'Puerto Maldonado': ['Tambopata'], Iquitos: ['Maynas', 'Iquitos'], 'Cerro de Pasco': ['Pasco', 'Chaupimarca'], Moquegua: ['Mariscal Nieto', 'Moquegua'],
  Tarapoto: ['San Martín', 'Tarapoto'], Chimbote: ['Santa', 'Chimbote'], Juliaca: ['San Román', 'Juliaca'], Ayacucho: ['Huamanga', 'Ayacucho'], 'Tingo María': ['Leoncio Prado', 'Rupa Rupa'],
  Cañete: ['Cañete', 'San Vicente de Cañete'], Chincha: ['Chincha', 'Chincha Alta'], Nasca: ['Nazca', 'Nazca'], Quillabamba: ['La Convención', 'Santa Ana'], 'La Merced': ['Chanchamayo', 'La Merced'], Bagua: ['Bagua', 'Bagua'], Espinar: ['Espinar'], Sicuani: ['Canchis', 'Sicuani'],
  Huamachuco: ['Sánchez Carrión', 'Huamachuco'], Talara: ['Talara', 'Pariñas'], 'La Oroya': ['Yauli', 'La Oroya'],
};
/** Otras formas de escribirlas. */
const TAMBIEN: Record<string, string> = {
  cuzco: 'Cusco', huamanga: 'Ayacucho', 'pto maldonado': 'Puerto Maldonado', 'cerro pasco': 'Cerro de Pasco', nazca: 'Nasca', 'san juan de marcona': 'Marcona', pedregal: 'Majes', 'el pedregal': 'Majes', 'coronel portillo': 'Pucallpa',
  tambopata: 'Puerto Maldonado', maynas: 'Iquitos', 'leoncio prado': 'Tingo María', yauri: 'Espinar', 'la convencion': 'Quillabamba', 'chincha alta': 'Chincha', tambogrande: 'Tambo Grande', 'pedro ruiz': 'Jazán', pichanaki: 'Bajo Pichanaqui', pichanaqui: 'Bajo Pichanaqui',
  'san vicente': 'San Vicente de Cañete', vitarte: 'Ate', sjl: 'San Juan de Lurigancho', sjm: 'San Juan de Miraflores', smp: 'San Martín de Porres', surco: 'Santiago de Surco', cercado: 'Cercado de Lima',
};
/** Provincias donde la lista no tiene agencia, con su capital si se llama distinto: se ven las de su departamento. */
const SIN_AGENCIA: Record<string, string> = {
  Amazonas: 'Condorcanqui, Rodríguez de Mendoza', Ancash: 'Aija, Antonio Raymondi, Asunción, Bolognesi, Chiquián, Corongo, Mariscal Luzuriaga, Ocros, Pallasca, Cabana, Pomabamba, Recuay, Sihuas', Apurímac: 'Antabamba, Aymaraes, Chalhuanca, Chincheros, Grau, Chuquibambilla',
  Arequipa: 'Condesuyos, Chuquibamba, La Unión de Arequipa, Cotahuasi', Ayacucho: 'Cangallo, Huanca Sancos, La Mar, Lucanas, Puquio, Parinacochas, Coracora, Paucar del Sara Sara, Pausa, Querobamba, Fajardo, Huancapi, Vilcas Huamán', Cajamarca: 'Santa Cruz de Succhabamba',
  Cusco: 'Acomayo, Canas, Yanaoca, Paruro, Paucartambo', Huancavelica: 'Acobamba, Angaraes, Lircay, Castrovirreyna, Churcampa, Huaytará, Tayacaja, Pampas', Huánuco: 'Dos de Mayo, Huacaybamba, Huamalíes, Llata, Lauricocha, Marañón, Pachitea, Panao, Puerto Inca, Yarowilca',
  Ica: 'Palpa', Junín: 'Junín', 'La Libertad': 'Bolívar, Gran Chimú, Cascas, Julcán, Pataz, Tayabamba, Santiago de Chuco', Lima: 'Cajatambo, Canta, Yauyos', Loreto: 'Datem del Marañón, Loreto, Nauta, Mariscal Castilla, Caballococha, Requena, Contamana', 'Madre de Dios': 'Manú',
  Moquegua: 'Omate', Pasco: 'Daniel Alcides Carrión, Yanahuanca', Puno: 'Carabaya, Macusani, Huancané, Lampa, Moho, San Antonio de Putina, Putina, Sandia, Yunguyo', Tacna: 'Candarave, Jorge Basadre, Locumba, Tarata', Ucayali: 'Atalaya, Purús',
};

export const llano = (t: string): string => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Todo lo que se reconoce como lugar: `departamento` solo si la lista no tiene agencia ahí. */
interface Lugar { nombre: string; departamento?: string }
let deLista: readonly ShalomAgency[] = [], claves = new Map<string, Lugar>();
function lugares(lista: readonly ShalomAgency[]): Map<string, Lugar> {
  if (lista === deLista) return claves;
  const m = new Map<string, Lugar>(), van = (n: string, departamento?: string) => { const k = llano(n); if (k && !m.has(k)) m.set(k, { nombre: n, departamento }); };
  Object.keys(LUGARES).forEach((n) => van(n));
  for (const campo of ['departamento', 'provincia', 'distrito'] as const) for (const a of lista) van(a[campo] ?? '');
  for (const [k, n] of Object.entries(TAMBIEN)) m.set(k, { nombre: n });
  for (const [d, l] of Object.entries(SIN_AGENCIA)) for (const n of l.split(', ')) van(n, d);
  deLista = lista;
  return (claves = m);
}
export const ciudades = (lista: readonly ShalomAgency[]): string[] => [...new Set([...lugares(lista).values()].map((l) => l.nombre))];

/** Una letra de más, de menos, cambiada o dos en desorden. */
export function casiIgual(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

export interface HallazgoAgencias {
  halladas: ShalomAgency[];
  /** La ciudad reconocida; '' si se buscó por calle, distrito o nombre de la agencia. */
  ciudad: string;
  departamento: string;
  /** false: la lista no tiene agencia en esa ciudad y `halladas` son las otras de su departamento. */
  hay: boolean;
}

/** Con el nombre completo o, a medio escribir, solo si no puede ser otro. */
function lugarDe(m: Map<string, Lugar>, q: string): Lugar | undefined {
  if (m.has(q) || q.length < 4) return m.get(q);
  const van = [...m].filter(([k]) => k.startsWith(q)).map(([, l]) => l);
  return new Set(van.map((l) => l.nombre)).size === 1 ? van[0] : undefined;
}
/** «agencia Pucallpa», «Tarapoto San Martín»: la ciudad más larga que se nombra; el departamento, si no hay ciudad. */
function lugarDentro(m: Map<string, Lugar>, q: string, departamentos: ReadonlySet<string>): Lugar | undefined {
  const dentro = [...m].filter(([k]) => k.length > 3 && ` ${q} `.includes(` ${k} `)).sort((a, b) => b[0].length - a[0].length).map(([, l]) => l);
  return dentro.find((l) => !departamentos.has(l.nombre)) ?? dentro[0];
}
const lugarParecido = (m: Map<string, Lugar>, q: string) => (q.length < 5 ? undefined : [...m].find(([k]) => casiIgual(k, q))?.[1]);

export function ubicarAgencias(lista: readonly ShalomAgency[], consulta: string): HallazgoAgencias {
  const q = llano(consulta), nada: HallazgoAgencias = { halladas: [], ciudad: '', departamento: '', hay: false };
  if (q.length < 2) return nada;
  const m = lugares(lista);
  const enLugar = ({ nombre: n, departamento }: Lugar): HallazgoAgencias => {
    if (departamento) return { halladas: lista.filter((a) => a.departamento === departamento), ciudad: n, departamento, hay: false };
    const [provincia, distrito] = LUGARES[n] ?? [n, n];
    // Primero su distrito; después el resto de su provincia, los distritos que se llaman igual y su departamento.
    const nivel = (a: ShalomAgency) => (a.provincia === provincia ? (a.distrito === distrito ? 0 : 1) : a.distrito === n ? 2 : a.departamento === n ? 3 : 4);
    const halladas = lista.map((a) => [nivel(a), a] as const).filter(([v]) => v < 4).sort((a, b) => a[0] - b[0]).map(([, a]) => a);
    return { halladas, ciudad: n, departamento: halladas[0]?.departamento ?? '', hay: halladas.length > 0 };
  };
  const general = (igual: (palabra: string, clave: string) => boolean): HallazgoAgencias => {
    const palabras = q.split(' '), dice = (t: string) => { const p = llano(t).split(' '); return palabras.every((c) => p.some((x) => igual(x, c))); };
    const van = lista.filter((a) => dice(`${a.nombre} ${a.distrito} ${a.provincia} ${a.departamento} ${a.direccion}`)), porNombre = new Set(van.filter((a) => dice(`${a.nombre} ${a.distrito} ${a.provincia}`)));
    return { ...nada, halladas: [...porNombre, ...van.filter((a) => !porNombre.has(a))], hay: van.length > 0 };
  };
  // «Pucallpa Ucayali»: la ciudad, con su departamento detrás.
  const suyo = lista.map((a) => ` ${llano(a.departamento)}`).find((d) => q.endsWith(d) && lugarDe(m, q.slice(0, -d.length)));
  const lugar = lugarDe(m, q) ?? (suyo && lugarDe(m, q.slice(0, -suyo.length)));
  if (lugar) return enLugar(lugar);
  const directas = general((x, c) => x.startsWith(c));
  if (directas.hay) return directas;
  const otro = lugarDentro(m, q, new Set(lista.map((a) => a.departamento))) ?? lugarParecido(m, q);
  return otro ? enLugar(otro) : general((x, c) => x.startsWith(c) || (c.length >= 5 && casiIgual(x, c)));
}

/** Lo que se lee debajo del buscador. Textos: tienda.json → textos.agencia_*. */
export function cuentaAgencias(h: HallazgoAgencias, texto: string, t: (clave: string, valores: Record<string, string>) => string): string {
  const n = h.halladas.length, v = { ciudad: h.ciudad || texto.trim(), departamento: h.departamento };
  if (llano(texto).length < 2) return '';
  if (!h.hay) return t(n ? 'agencia_otras' : 'agencia_ninguna', v);
  return n === 1 ? '1 agencia. Tócala para elegirla.' : `${n} agencias. Toca la tuya.`;
}

/* ── «No veo mi agencia»: el pedido sigue y la agencia se coordina por WhatsApp ── */
const PENDIENTE = ' (agencia por coordinar)';
export const agenciaPorCoordinar = (lugar: string, departamento = ''): ShalomAgency => ({ nombre: lugar.replace(/[\s*_~`<>]+/g, ' ').trim().slice(0, 80) + PENDIENTE, direccion: '', departamento });
export const estaPorCoordinar = (a: { nombre: string } | null | undefined): boolean => !!a?.nombre.endsWith(PENDIENTE);
/** La que quedó guardada en este navegador, aunque la lista nueva le haya puesto tildes, puntos o la ciudad delante. null: ya no está y se vuelve a elegir. */
export const recordarAgencia = (lista: readonly ShalomAgency[], nombre: string, departamento: string): ShalomAgency | null =>
  lista.find((a) => a.departamento === departamento && [a.nombre, a.nombre.replace(/^[^:]+: /, '')].some((n) => llano(n) === llano(nombre.replace(/ CO\b/, '')))) ?? (nombre.length > PENDIENTE.length && nombre.endsWith(PENDIENTE) ? { nombre, direccion: '', departamento } : null);
