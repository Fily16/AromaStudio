import {
  CategoriaEditable, ContenidoTienda, Enlace, ImagenEditable, IngredienteEditable, ItemSeccion, MarcaEditable,
  PaginaEditable, PaginaId, Palanca, PasoEditable, PasoRutina, PreguntaFrecuente, ProductoBelleza,
  PielEditable, RedSocial, Seccion, TexturaEditable,
} from './modelos';

/**
 * Lee los JSON editables SIN confiar en ellos: lo que falte o venga mal se completa con el respaldo
 * y se anota en `avisos` (se ven en la consola). Nada de aquí lanza errores.
 */

/** Imagen neutra cuando falta una foto: un rectángulo de papel, sin texto ni marca. */
export const IMAGEN_RESPALDO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='800' viewBox='0 0 600 800'%3E%3Crect width='600' height='800' fill='%23EAE3DB'/%3E%3C/svg%3E";

export const PASOS: PasoRutina[] = ['limpiar', 'tratar', 'hidratar', 'proteger'];

export const PAGINAS: PaginaId[] = [
  'inicio', 'catalogo', 'categoria', 'marca', 'producto', 'perfume', 'promocion', 'favoritos', 'buscador', 'bolsa',
  'mayorista', 'nosotros', 'ayuda', 'mi-pedido', 'contacto', 'no-encontrada', 'legales',
];

type Obj = Record<string, unknown>;
const esObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const texto = (v: unknown, def = ''): string => (typeof v === 'string' ? v : def);
const bool = (v: unknown, def: boolean): boolean => (typeof v === 'boolean' ? v : def);
const num = (v: unknown, def: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : def);
const textos = (v: unknown, def: string[] = []): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : def;

/** Solo sirven si la dirección termina en uno de esos anchos ('…-1000.webp'): si no, no se sabría cómo pedir los demás. */
function anchosDe(v: unknown, src: string): number[] | undefined {
  const l = Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x) && x > 0).sort((a, b) => a - b) : [];
  const propio = /-(\d+)\.webp$/.exec(src);
  return propio && l.includes(+propio[1]) ? l : undefined;
}

export function leerImagen(v: unknown): ImagenEditable | undefined {
  if (!esObj(v) || !texto(v['src']).trim()) return undefined;
  const img: ImagenEditable = {
    src: texto(v['src']), alt: texto(v['alt']),
    ancho: num(v['ancho'], 0) || 800, alto: num(v['alto'], 0) || 800,
  };
  if (texto(v['srcMovil'])) img.srcMovil = texto(v['srcMovil']);
  if (texto(v['foco'])) img.foco = texto(v['foco']);
  const anchos = anchosDe(v['anchos'], img.src), movil = anchosDe(v['anchosMovil'], img.srcMovil ?? '');
  if (anchos) img.anchos = anchos;
  if (movil) img.anchosMovil = movil;
  return img;
}

export function imagenRespaldo(alt = ''): ImagenEditable {
  return { src: IMAGEN_RESPALDO, alt, ancho: 600, alto: 800 };
}

/** Para `(error)="usarRespaldo($event)"` en un <img>: nunca queda el icono de imagen rota. */
export function usarRespaldo(ev: Event): void {
  const img = ev.target as HTMLImageElement | null;
  if (!img || img.src === IMAGEN_RESPALDO) return;
  img.removeAttribute('srcset');
  img.parentElement?.querySelectorAll('source').forEach((s) => s.remove());
  img.src = IMAGEN_RESPALDO;
}

/* ───────────── belleza.json ───────────── */

/** Un dato de la ficha. «No hallado» es una nota de trabajo: nunca llega a la tienda. */
const dato = (v: unknown): string => { const t = texto(v).trim(); return /^no hallad[oa]/i.test(t) ? '' : t; };
const PIELES = ['grasa', 'mixta', 'normal', 'seca', 'sensible', 'todo tipo'];
/** Solo pieles conocidas; lo demás se ignora para no prometer de más. */
const pieles = (v: unknown): string[] =>
  [...new Set(textos(v).map((x) => x.trim().toLowerCase().replace(/^todo tipo de piel$/, 'todo tipo')))].filter((x) => PIELES.includes(x));

export function leerBelleza(json: unknown): { productos: ProductoBelleza[]; avisos: string[] } {
  const avisos: string[] = [];
  const lista = Array.isArray(json) ? json : esObj(json) && Array.isArray(json['productos']) ? json['productos'] : null;
  if (!lista) return { productos: [], avisos: ['belleza.json no tiene la lista «productos»'] };

  const vistos = new Set<string>();
  const productos: ProductoBelleza[] = [];
  lista.forEach((v: unknown, i: number) => {
    const p = esObj(v) ? v : {};
    const slug = texto(p['slug']).trim();
    const nombre = texto(p['nombre']).trim();
    const pr = esObj(p['precios']) ? p['precios'] : {};
    const caja6 = num(pr['caja6'], 0);
    const caja12 = num(pr['caja12'], 0);
    // Sin identidad o sin precio no se puede vender: se omite, los demás siguen.
    if (!slug || !nombre || vistos.has(slug) || caja6 <= 0 || caja12 <= 0) {
      avisos.push(`producto ${i + 1} (${slug || 'sin slug'}) omitido: falta nombre o precio, o está repetido`);
      return;
    }
    vistos.add(slug);
    const marca = texto(p['marca']);
    const paso = PASOS.find((x) => x === p['paso']);
    if (!paso) avisos.push(`${slug}: paso desconocido, se usa «tratar»`);
    const recorte = leerImagen(p['recorte']);
    if (!recorte) avisos.push(`${slug}: sin recorte, se usa la imagen neutra`);
    const foto = leerImagen(p['foto']);
    const unidad = num(pr['unidad'], 0) > 0 ? num(pr['unidad'], 0) : null;
    const pide = p['venta'] === 'consultar';
    const baja = unidad !== null && unidad >= caja6 && caja6 >= caja12;
    // Nunca se vende con un precio dudoso: si llevar más no baja (o falta el de 1), se consulta.
    if (!pide && !baja) avisos.push(`${slug}: ${unidad === null ? 'sin precio de 1 unidad' : 'los precios no bajan de 1 a 6 a 12'}, se muestra «Consultar precio»`);
    const tono = texto(p['tono']);
    productos.push({
      slug, nombre, marca, paso: paso ?? 'tratar',
      codigoBarras: texto(p['codigoBarras']).trim() || null,
      nombreCorto: texto(p['nombreCorto']).trim() || nombre,
      tipoProducto: texto(p['tipoProducto']).trim(), paraQue: texto(p['paraQue']).trim(), paraQueCorto: texto(p['paraQueCorto']).trim(), distinto: texto(p['distinto']).trim(), avisoSensible: texto(p['avisoSensible']).trim(),
      tamano: dato(p['tamano']), proteccion: dato(p['proteccion']),
      categoria: texto(p['categoria']), textura: texto(p['textura']),
      tono: /^#[0-9a-f]{6}$/i.test(tono) ? tono : '#EAE3DB',
      recorte: recorte ?? imagenRespaldo(`${marca} ${nombre}`.trim()),
      ...(foto ? { foto } : {}),
      galeria: (Array.isArray(p['galeria']) ? p['galeria'] : []).map(leerImagen).filter((x): x is ImagenEditable => !!x),
      datos: textos(p['datos']), piel: pieles(p['piel']), ingredientes: textos(p['ingredientes']),
      ingredientesSlugs: textos(p['ingredientesSlugs']),
      ingredientesCompletos: dato(p['ingredientesCompletos']), ingredientesNota: dato(p['ingredientesNota']),
      modoUso: dato(p['modoUso']) || null, usoCorto: dato(p['usoCorto']), seSiente: dato(p['seSiente']), duracionAbierto: dato(p['duracionAbierto']),
      venta: pide || !baja ? 'consultar' : 'directa',
      precios: { unidad, caja6, caja12 },
      visible: bool(p['visible'], true), orden: num(p['orden'], i + 1),
    });
  });
  productos.sort((a, b) => a.orden - b.orden);
  return { productos, avisos };
}

/* ───────────── tienda.json ───────────── */

function enlace(v: unknown): Enlace | undefined {
  if (!esObj(v) || !texto(v['texto']) || !texto(v['destino'])) return undefined;
  const e: Enlace = { texto: texto(v['texto']), destino: texto(v['destino']) };
  if (texto(v['mensaje'])) e.mensaje = texto(v['mensaje']);
  return e;
}
const enlaces = (v: unknown, def: Enlace[]): Enlace[] =>
  Array.isArray(v) ? v.map(enlace).filter((x): x is Enlace => !!x) : def;

function mapa(v: unknown, def: Record<string, string>): Record<string, string> {
  const out = { ...def };
  if (esObj(v)) for (const [k, x] of Object.entries(v)) if (typeof x === 'string') out[k] = x;
  return out;
}

/**
 * Lista de objetos identificados por `clave`: el JSON manda en qué hay y en qué orden; lo que le
 * falte a cada uno se completa con el del mismo identificador en el respaldo.
 */
function lista<T>(v: unknown, def: T[], clave: keyof T & string, leer: (o: Obj, d: T | undefined) => T): T[] {
  if (!Array.isArray(v)) return def;
  const vistos = new Set<string>();
  const out: T[] = [];
  for (const o of v) {
    const id = esObj(o) ? texto(o[clave]) : '';
    if (!id || vistos.has(id)) continue;
    vistos.add(id);
    out.push(leer(o as Obj, def.find((d) => d[clave] === (id as unknown))));
  }
  return out.length || v.length === 0 ? out : def;
}

const conImagen = <T extends { imagen?: ImagenEditable }>(base: T, v: unknown, def?: ImagenEditable): T => {
  const imagen = leerImagen(v) ?? def;
  return imagen ? { ...base, imagen } : base;
};

function item(o: Obj, d?: ItemSeccion): ItemSeccion {
  const base: ItemSeccion = { id: texto(o['id']), titulo: texto(o['titulo'], d?.titulo), texto: texto(o['texto'], d?.texto) };
  const e = enlace(o['enlace']) ?? d?.enlace;
  if (e) base.enlace = e;
  return conImagen(base, o['imagen'], d?.imagen);
}

export function seccionVacia(id: string): Seccion {
  return { id, visible: false, titulo: '', texto: '', textos: {}, imagenes: {}, acciones: [], items: [], productos: [] };
}

function seccion(o: Obj, d?: Seccion): Seccion {
  const imagenes = { ...(d?.imagenes ?? {}) };
  if (esObj(o['imagenes'])) {
    for (const [k, v] of Object.entries(o['imagenes'])) {
      const img = leerImagen(v);
      if (img) imagenes[k] = img;
    }
  }
  const s: Seccion = {
    id: texto(o['id']), visible: bool(o['visible'], d?.visible ?? true),
    titulo: texto(o['titulo'], d?.titulo), texto: texto(o['texto'], d?.texto),
    textos: mapa(o['textos'], d?.textos ?? {}), imagenes,
    acciones: enlaces(o['acciones'], d?.acciones ?? []),
    items: lista(o['items'], d?.items ?? [], 'id', item),
    productos: textos(o['productos'], d?.productos ?? []),
  };
  // «solo_con_texto»: espera un dato del dueño; se enciende sola al escribir su texto.
  if (o['solo_con_texto'] === true && !s.texto.trim()) s.visible = false;
  const pendiente = texto(o['pendiente'], d?.pendiente);
  // Una sección marcada como pendiente nunca se muestra, aunque alguien le ponga visible:true sin completarla.
  return pendiente ? { ...s, pendiente, visible: false } : s;
}

function pagina(v: unknown, d: PaginaEditable): PaginaEditable {
  if (!esObj(v)) return d;
  const seo = esObj(v['seo']) ? v['seo'] : {};
  return {
    seo: { titulo: texto(seo['titulo'], d.seo.titulo), descripcion: texto(seo['descripcion'], d.seo.descripcion) },
    secciones: lista(v['secciones'], d.secciones, 'id', seccion),
  };
}

const PALANCAS: readonly Palanca[] = ['provinciaAdelanto', 'clientesReales', 'regalo', 'compararPrecio', 'ayudaElegir', 'sinSalir', 'fechaLlegada', 'vuelta3', 'destinoSimple'];

/** Lo mínimo para que la tienda se vea aunque los dos JSON fallen por completo. */
export function tiendaMinima(): ContenidoTienda {
  const paginas = Object.fromEntries(
    PAGINAS.map((id) => [id, { seo: { titulo: 'Nurevia', descripcion: '' }, secciones: [] }]),
  ) as unknown as Record<PaginaId, PaginaEditable>;
  return {
    palancas: Object.fromEntries(PALANCAS.map((k) => [k, false])) as ContenidoTienda['palancas'], siPalanca: {}, empaqueRegalo: 0,
    marca: { nombre: 'Nurevia', lema: '', descripcion: '' },
    contacto: { ciudad: '', mensajeWhatsApp: 'Hola, Nurevia. Tengo una consulta.' },
    redes: [], menu: [{ texto: 'Ver todo', destino: '/catalogo' }, { texto: 'Perfumes', destino: '/catalogo?tipo=perfume' }],
    menuAparte: [{ texto: 'Para negocios', destino: '/mayorista' }, { texto: 'Cómo comprar', destino: '/ayuda' }],
    pie: [], textos: {}, paginas, categorias: [], marcas: [],
    pasos: [
      { slug: 'limpiar', nombre: 'Limpiar', texto: '' }, { slug: 'tratar', nombre: 'Tratar', texto: '' },
      { slug: 'hidratar', nombre: 'Hidratar', texto: '' }, { slug: 'proteger', nombre: 'Proteger', texto: '' },
    ],
    texturas: [], ingredientes: [],
    pieles: [['grasa', 'Grasa'], ['mixta', 'Mixta'], ['normal', 'Normal'], ['seca', 'Seca'], ['sensible', 'Sensible']].map(([slug, nombre]) => ({ slug, nombre, ayuda: '' })),
    preguntasFrecuentes: [],
    perfumes: { noDestacar: [506], prioridad: [], recortes: {} },
  };
}

export function leerTienda(json: unknown, def: ContenidoTienda = tiendaMinima()): { tienda: ContenidoTienda; avisos: string[] } {
  const avisos: string[] = [];
  if (!esObj(json)) return { tienda: def, avisos: ['tienda.json no es un objeto: se usa el respaldo'] };
  for (const k of Object.keys(def)) if (!(k in json)) avisos.push(`tienda.json: falta «${k}», se usa el respaldo`);

  const m = esObj(json['marca']) ? json['marca'] : {};
  const c = esObj(json['contacto']) ? json['contacto'] : {};
  const pf = esObj(json['perfumes']) ? json['perfumes'] : {};
  const pgs = esObj(json['paginas']) ? json['paginas'] : {};
  const paginas = {} as Record<PaginaId, PaginaEditable>;
  for (const id of PAGINAS) {
    if (!(id in pgs)) avisos.push(`tienda.json: falta la página «${id}», se usa el respaldo`);
    paginas[id] = pagina(pgs[id], def.paginas[id]);
  }

  const basica = <T extends CategoriaEditable | MarcaEditable>(o: Obj, d?: T) =>
    conImagen(
      { slug: texto(o['slug']), nombre: texto(o['nombre'], d?.nombre) || texto(o['slug']), texto: texto(o['texto'], d?.texto) } as {
        slug: string; nombre: string; texto: string; imagen?: ImagenEditable;
      },
      o['imagen'], d?.imagen,
    );

  const sip = esObj(json['siPalanca']) ? json['siPalanca'] : {}, pal = esObj(json['palancas']) ? json['palancas'] : {};
  const tienda: ContenidoTienda = {
    palancas: Object.fromEntries(PALANCAS.map((k) => [k, bool(pal[k], def.palancas[k])])) as ContenidoTienda['palancas'],
    siPalanca: Object.fromEntries(PALANCAS.flatMap((k) => { const x = sip[k]; return esObj(x) ? [[k, { textos: mapa(x['textos'], {}), ayuda: mapa(x['ayuda'], {}), frases: mapa(x['frases'], {}) }]] : []; })),
    empaqueRegalo: typeof json['empaqueRegalo'] === 'number' && json['empaqueRegalo'] > 0 ? json['empaqueRegalo'] : def.empaqueRegalo,
    marca: {
      nombre: texto(m['nombre'], def.marca.nombre), lema: texto(m['lema'], def.marca.lema),
      descripcion: texto(m['descripcion'], def.marca.descripcion),
    },
    contacto: {
      ciudad: texto(c['ciudad'], def.contacto.ciudad),
      mensajeWhatsApp: texto(c['mensajeWhatsApp'], def.contacto.mensajeWhatsApp),
    },
    redes: lista<RedSocial>(json['redes'], def.redes, 'id', (o, d) => ({
      id: texto(o['id']), nombre: texto(o['nombre'], d?.nombre), usuario: texto(o['usuario'], d?.usuario),
      url: texto(o['url'], d?.url), visible: bool(o['visible'], d?.visible ?? true),
    })).filter((r) => /^https:\/\//.test(r.url)),
    menu: enlaces(json['menu'], def.menu),
    menuAparte: enlaces(json['menuAparte'], def.menuAparte),
    pie: Array.isArray(json['pie'])
      ? json['pie'].filter(esObj).map((g) => ({ titulo: texto(g['titulo']), enlaces: enlaces(g['enlaces'], []) }))
      : def.pie,
    textos: mapa(json['textos'], def.textos),
    paginas,
    categorias: lista<CategoriaEditable>(json['categorias'], def.categorias, 'slug', (o, d) => ({
      ...basica(o, d), singular: texto(o['singular'], d?.singular), visible: bool(o['visible'], d?.visible ?? true),
    })),
    marcas: lista<MarcaEditable>(json['marcas'], def.marcas, 'slug', (o, d) => ({
      ...basica(o, d), visible: bool(o['visible'], d?.visible ?? true),
    })),
    // Los pasos son fijos (los usa el tipo PasoRutina): solo se editan nombre, texto y orden.
    pasos: (() => {
      const leidos = lista<PasoEditable>(json['pasos'], def.pasos, 'slug', (o, d) => ({
        slug: texto(o['slug']) as PasoRutina, nombre: texto(o['nombre'], d?.nombre) || texto(o['slug']), texto: texto(o['texto'], d?.texto),
      }))
        .filter((p) => PASOS.includes(p.slug));
      return [...leidos, ...def.pasos.filter((d) => !leidos.some((p) => p.slug === d.slug))];
    })(),
    texturas: lista<TexturaEditable>(json['texturas'], def.texturas, 'slug', (o, d) => ({
      slug: texto(o['slug']), nombre: texto(o['nombre'], d?.nombre) || texto(o['slug']), texto: texto(o['texto'], d?.texto),
      visible: bool(o['visible'], d?.visible ?? true),
    })),
    ingredientes: lista<IngredienteEditable>(json['ingredientes'], def.ingredientes, 'slug', (o, d) => ({
      slug: texto(o['slug']), nombre: texto(o['nombre'], d?.nombre) || texto(o['slug']), texto: texto(o['texto'], d?.texto),
      terminos: textos(o['terminos'], d?.terminos),
      destacado: bool(o['destacado'], d?.destacado ?? false), visible: bool(o['visible'], d?.visible ?? true),
    })),
    pieles: lista<PielEditable>(json['pieles'], def.pieles, 'slug', (o, d) => ({
      slug: texto(o['slug']), nombre: texto(o['nombre'], d?.nombre) || texto(o['slug']), ayuda: texto(o['ayuda'], d?.ayuda),
    })),
    preguntasFrecuentes: lista<PreguntaFrecuente>(json['preguntasFrecuentes'], def.preguntasFrecuentes, 'id', (o, d) => ({
      id: texto(o['id']), tema: texto(o['tema'], d?.tema ?? 'comprar') as PreguntaFrecuente['tema'],
      pregunta: texto(o['pregunta'], d?.pregunta), respuesta: texto(o['respuesta'], d?.respuesta),
      visible: bool(o['visible'], d?.visible ?? true),
    })).filter((p) => p.pregunta && p.respuesta),
    perfumes: {
      noDestacar: Array.isArray(pf['noDestacar'])
        ? pf['noDestacar'].filter((x): x is number => typeof x === 'number')
        : def.perfumes.noDestacar,
      prioridad: textos(pf['prioridad'], def.perfumes.prioridad),
      recortes: esObj(pf['recortes']) ? leerRecortes(pf['recortes']) : def.perfumes.recortes,
    },
  };
  return { tienda, avisos };
}

function leerRecortes(o: Record<string, unknown>): ContenidoTienda['perfumes']['recortes'] {
  const out: ContenidoTienda['perfumes']['recortes'] = {};
  for (const [id, v] of Object.entries(o)) {
    if (!/^\d+$/.test(id) || !esObj(v)) continue;
    const ancho = v['ancho'], alto = v['alto'], fotoPanel = v['fotoPanel'];
    if (typeof ancho === 'number' && typeof alto === 'number' && ancho > 0 && alto > 0 && typeof fotoPanel === 'string') out[id] = { fotoPanel, ancho, alto };
  }
  return out;
}
