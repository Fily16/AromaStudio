import { ShalomAgency } from '../../data/shalom-agencies';

/**
 * Buscar una agencia Shalom por como la gente llama a su ciudad, no por el nombre de la agencia:
 * «Pucallpa» figura como Callería y Manantay. Sin tildes y con hasta una letra equivocada.
 */

/** Ciudad o departamento → [departamento, lo que dicen sus agencias, lo que dicen las de al lado]. Sin lo segundo, la lista no tiene ninguna ahí. */
type Lugar = readonly [departamento: string, en?: string, cerca?: string];
const LUGARES: Record<string, Lugar> = {
  // Capitales de departamento.
  Chachapoyas: ['Amazonas', '', 'pedro ruiz'], Huaraz: ['Ancash', 'huaraz'], Abancay: ['Apurímac', 'abancay'], Arequipa: ['Arequipa', 'arequipa'],
  Ayacucho: ['Ayacucho'], Cajamarca: ['Cajamarca', 'cajamarca co'], Callao: ['Callao', 'callao'], Cusco: ['Cusco', 'cusco'], Huancavelica: ['Huancavelica', 'huancavelica'],
  Huánuco: ['Huánuco', '', 'ambo'], Ica: ['Ica', 'ica av|ica urb|grau con marcavelica|tinguina|parcona'], Huancayo: ['Junín', 'huancayo'], Trujillo: ['La Libertad', 'trujillo'],
  Chiclayo: ['Lambayeque', 'chiclayo'], Lima: ['Lima'], Iquitos: ['Loreto', 'iquitos|maynas'], 'Puerto Maldonado': ['Madre de Dios', 'tambopata tambopata|pto maldonado|las piedras'],
  Moquegua: ['Moquegua', 'moquegua'], 'Cerro de Pasco': ['Pasco'], Piura: ['Piura', 'piura piura|santa rosa piura|castilla piura|26 de octubre|105 piura'], Puno: ['Puno', 'puno puno|incas puno|salcedo puno'],
  Moyobamba: ['San Martín', '', 'nueva cajamarca|rioja'], Tacna: ['Tacna', 'tacna'], Tumbes: ['Tumbes', 'tumbes'], Pucallpa: ['Ucayali', 'coronel portillo'],
  // Departamentos que no se llaman como su capital.
  Amazonas: ['Amazonas'], Ancash: ['Ancash'], Apurímac: ['Apurímac'], Junín: ['Junín'], 'La Libertad': ['La Libertad'], Lambayeque: ['Lambayeque', 'lambayeque centro'], Loreto: ['Loreto'],
  'Madre de Dios': ['Madre de Dios'], Pasco: ['Pasco'], 'San Martín': ['San Martín'], Ucayali: ['Ucayali'],
  // Ciudades y provincias.
  Tarapoto: ['San Martín', '', 'picota|bellavista'], Juanjuí: ['San Martín', '', 'saposoa|bellavista'], Rioja: ['San Martín', 'rioja', 'nueva cajamarca'], Yurimaguas: ['Loreto'],
  Jaén: ['Cajamarca', 'jaen'], Cajabamba: ['Cajamarca', '', 'cajamarca co'], Bagua: ['Amazonas', 'bagua'], Utcubamba: ['Amazonas', 'bagua grande'],
  Chimbote: ['Ancash', 'chimbote|santa elvira|los pescadores'], Santa: ['Ancash', 'chimbote|santa elvira|los pescadores'], Huarmey: ['Ancash', '', 'casma'],
  Barranca: ['Lima', 'barranca'], Huacho: ['Lima', 'huacho', 'huaura'], Cañete: ['Lima', '', 'mala'], 'San Vicente de Cañete': ['Lima', '', 'mala'], Huaral: ['Lima', 'huaral'],
  Chincha: ['Ica', '', 'pisco'], 'Chincha Alta': ['Ica', '', 'pisco'], Pisco: ['Ica', 'pisco pisco|pisco ica'], Nasca: ['Ica', 'nasca|nazca'], Marcona: ['Ica', 'marcona'],
  Camaná: ['Arequipa', '', 'majes'], Mollendo: ['Arequipa', '', 'matarani'], Islay: ['Arequipa', 'islay'], 'El Pedregal': ['Arequipa', 'majes'], Majes: ['Arequipa', 'majes'], Ilo: ['Moquegua'],
  Juliaca: ['Puno', 'san roman'], 'San Román': ['Puno', 'san roman'], Ilave: ['Puno', '', 'puno puno'], Ayaviri: ['Puno', '', 'azangaro'], Quillabamba: ['Cusco'], 'La Convención': ['Cusco'],
  Urubamba: ['Cusco', 'urubamba', 'calca'], Yauri: ['Cusco', 'espinar'], Canchis: ['Cusco', 'sicuani|canchis'],
  Paita: ['Piura', '', 'piura piura'], Sullana: ['Piura', 'sullana piura'], Talara: ['Piura', '', 'el alto|los organos|mancora'], Chulucanas: ['Piura', '', 'tambo grande'], Tambogrande: ['Piura', 'tambo grande'], Ayabaca: ['Piura', '', 'paimas'],
  Chepén: ['La Libertad', '', 'guadalupe|pacasmayo'], Huamachuco: ['La Libertad', '', 'otuzco'], 'Casa Grande': ['La Libertad', '', 'paijan'], Ascope: ['La Libertad', '', 'paijan'], Huanchaco: ['La Libertad', 'huanchaco', 'trujillo'],
  Motupe: ['Lambayeque', '', 'olmos'], Jauja: ['Junín', '', 'huancayo'], Satipo: ['Junín', 'satipo'], Chanchamayo: ['Junín', 'chanchamayo'], 'Tingo María': ['Huánuco', 'tingo maria'], Huanta: ['Ayacucho'],
  'La Merced': ['Junín', 'la merced chanchamayo'], Tarma: ['Junín', 'tarma'], 'La Oroya': ['Junín', 'la oroya'], Oxapampa: ['Pasco', 'oxapampa'], Andahuaylas: ['Apurímac', 'andahuaylas'], Sicuani: ['Cusco', 'sicuani'], Calca: ['Cusco', 'calca'],
  Máncora: ['Piura', 'mancora'], Sechura: ['Piura', 'sechura'], Huancabamba: ['Piura', 'huancabamba'], Chota: ['Cajamarca', 'chota'], Cutervo: ['Cajamarca', 'cutervo'], Celendín: ['Cajamarca', 'celendin'], Bambamarca: ['Cajamarca', 'bambamarca'],
  Tocache: ['San Martín', 'tocache'], 'Nueva Cajamarca': ['San Martín', 'nueva cajamarca'], Bellavista: ['San Martín', 'san martin bellavista'], Picota: ['San Martín', 'picota'], Ferreñafe: ['Lambayeque', 'ferrenafe'], Olmos: ['Lambayeque', 'olmos'],
  Pacasmayo: ['La Libertad', 'pacasmayo'], Virú: ['La Libertad', 'viru'], Otuzco: ['La Libertad', 'otuzco'], Casma: ['Ancash', 'casma'], Caraz: ['Ancash', 'caraz'], Desaguadero: ['Puno', 'desaguadero'], Azángaro: ['Puno', 'azangaro'],
};
/** Otras formas de escribirlas. */
const TAMBIEN: Record<string, string> = {
  cuzco: 'Cusco', huamanga: 'Ayacucho', 'pto maldonado': 'Puerto Maldonado', 'cerro pasco': 'Cerro de Pasco', 'nuevo chimbote': 'Chimbote', nazca: 'Nasca', 'san juan de marcona': 'Marcona', pedregal: 'El Pedregal',
  calleria: 'Pucallpa', 'coronel portillo': 'Pucallpa', tambopata: 'Puerto Maldonado', maynas: 'Iquitos', 'cerro de pasco pasco': 'Cerro de Pasco', 'leoncio prado': 'Tingo María', espinar: 'Yauri',
};

export const llano = (t: string): string => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const CLAVES = new Map([...Object.keys(LUGARES).map((n) => [llano(n), n] as const), ...Object.entries(TAMBIEN)]);
export const CIUDADES: readonly string[] = Object.keys(LUGARES);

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

function lugarDe(q: string): string {
  const exacto = CLAVES.get(q);
  if (exacto) return exacto;
  // A medio escribir: solo si no puede ser otra.
  if (q.length >= 4) { const van = new Set([...CLAVES].filter(([k]) => k.startsWith(q)).map(([, n]) => n)); if (van.size === 1) return [...van][0]; }
  return '';
}
/** «agencia Pucallpa», «Tarapoto San Martín»: la ciudad más larga que se nombra; con una letra equivocada, al final. */
function lugarDentro(q: string): string {
  const dentro = [...CLAVES].filter(([k]) => k.length > 3 && ` ${q} `.includes(` ${k} `)).sort((a, b) => b[0].length - a[0].length);
  // «Tarapoto San Martín»: manda la ciudad, no el departamento.
  const ciudad = dentro.find(([, n]) => LUGARES[n][0] !== n) ?? dentro[0];
  return ciudad?.[1] ?? '';
}
const lugarParecido = (q: string) => (q.length < 5 ? '' : [...CLAVES].find(([k]) => casiIgual(k, q))?.[1] ?? '');

export function ubicarAgencias(lista: readonly ShalomAgency[], consulta: string): HallazgoAgencias {
  const q = llano(consulta), nada: HallazgoAgencias = { halladas: [], ciudad: '', departamento: '', hay: false };
  if (q.length < 2) return nada;
  const enLugar = (n: string): HallazgoAgencias => {
    const [departamento, en, cerca] = LUGARES[n], suyas = lista.filter((a) => a.departamento === departamento);
    const con = (frases?: string) => (frases ? suyas.filter((a) => { const t = ` ${llano(`${a.nombre} ${a.direccion}`)} `; return frases.split('|').some((f) => t.includes(` ${f} `)); }) : []);
    const esDepartamento = llano(n) === llano(departamento), ahi = esDepartamento && !en ? (cerca || !suyas.length ? [] : suyas) : con(en);
    const primero = ahi.length ? ahi : con(cerca);
    // Un departamento trae todas; una ciudad con agencia, solo las suyas; sin agencia, las de su departamento.
    const resto = esDepartamento || !ahi.length ? suyas.filter((a) => !primero.includes(a)) : [];
    return { halladas: [...primero, ...resto], ciudad: n, departamento, hay: ahi.length > 0 };
  };
  const general = (igual: (palabra: string, clave: string) => boolean): HallazgoAgencias => {
    const claves = q.split(' '), dice = (t: string) => { const p = llano(t).split(' '); return claves.every((c) => p.some((x) => igual(x, c))); };
    const van = lista.filter((a) => dice(`${a.nombre} ${a.direccion}`)), porNombre = van.filter((a) => dice(a.nombre));
    return { ...nada, halladas: [...porNombre, ...van.filter((a) => !porNombre.includes(a))], hay: van.length > 0 };
  };
  const lugar = lugarDe(q);
  if (lugar) return enLugar(lugar);
  const directas = general((x, c) => x.startsWith(c));
  if (directas.hay) return directas;
  const otro = lugarDentro(q) || lugarParecido(q);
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
/** La que quedó guardada en este navegador. */
export const recordarAgencia = (lista: readonly ShalomAgency[], nombre: string, departamento: string): ShalomAgency | null =>
  lista.find((a) => a.nombre === nombre && a.departamento === departamento) ?? (nombre.length > PENDIENTE.length && nombre.endsWith(PENDIENTE) ? { nombre, direccion: '', departamento } : null);
