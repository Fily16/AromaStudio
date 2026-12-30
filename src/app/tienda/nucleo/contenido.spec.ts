import { TestBed } from '@angular/core/testing';
import BELLEZA from '../../../../public/contenido/belleza.json';
import TIENDA from '../../../../public/contenido/tienda.json';
import { ContenidoService, resolverEnlace } from './contenido.service';
import { PAGINAS, IMAGEN_RESPALDO, leerBelleza, leerTienda, tiendaMinima } from './validar-contenido';
import { aSlug, leerPrecio, normalizar, rellenar, soles } from './texto';
import { montar } from './pruebas.ayuda';

/** Copia de la lista aprobada (semana-13/00_PLAN/lista_blanca.json): [caja de 6, caja de 12]. */
const APROBADOS: [number, number][] = [
  [59, 54], [61, 56], [68, 62], [69, 64], [70, 65], [77, 71], [77, 71], [78, 72], [79, 73], [86, 79], [91, 84],
  [98, 90], [98, 90], [101, 94], [108, 100], [109, 101], [111, 102], [114, 106], [203, 187],
];

/** Precio de 1 unidad (ronda 2, precios.json). Madeca se consulta hasta que el dueño confirme. */
const DE_UNA: (number | null)[] = [64, 66, 74, 74, 75, 83, 83, 84, 85, 93, 98, 106, 106, 108, 116, 117, 120, 122, null];

describe('texto', () => {
  it('formatea soles', () => {
    expect([59, 1218, 59.9, 0, -5, 1234567].map(soles)).toEqual(['S/ 59', 'S/ 1,218', 'S/ 59.90', 'S/ 0', '-S/ 5', 'S/ 1,234,567']);
  });
  it('lee precios escritos por una persona', () => {
    expect(['75', '75,50', 'S/ 1,200', '1,200.50', '', 'abc', '0', '-3', null].map(leerPrecio)).toEqual([75, 75.5, 1200, 1200.5, null, null, null, null, null]);
  });
  it('normaliza sin tildes y arma slugs', () => {
    expect(normalizar('  Ácido  Hialurónico ')).toBe('acido hialuronico');
    expect(aSlug('Dr.Althea')).toBe('dr-althea');
    expect(aSlug('Beauty of Joseon')).toBe('beauty-of-joseon');
    expect(rellenar('{nombre} | {otro}', { nombre: 'Anua' })).toBe('Anua | {otro}');
  });
});

describe('belleza.json', () => {
  const { productos, avisos } = leerBelleza(BELLEZA);
  it('trae los 19 sin avisos y con el precio aprobado, uno por uno', () => {
    expect(avisos).toEqual([]);
    expect(productos.map((p) => [p.precios.caja6, p.precios.caja12])).toEqual(APROBADOS);
    expect(productos.map((p) => p.precios.unidad)).toEqual(DE_UNA);
    expect(productos.filter((p) => p.venta === 'consultar').map((p) => p.nombreCorto)).toEqual(['Madeca Cream Time Reverse']);
  });
  it('en todo lo que se vende, llevar más siempre baja el precio de cada uno', () => {
    for (const { slug, venta, precios: p } of productos) if (venta === 'directa') expect(p.unidad! > p.caja6 && p.caja6 > p.caja12, slug).toBe(true);
  });
  it('las fichas están completas y solo dicen lo que la marca declara', () => {
    const de = (f: (p: (typeof productos)[number]) => unknown) => productos.filter(f).map((p) => p.slug);
    expect(de((p) => !p.tamano || !p.ingredientesCompletos || !p.modoUso)).toEqual([]);
    // La lista va entera y literal: cuántos nombres trae cada una en la fuente.
    expect(productos.map((p) => p.ingredientesCompletos.split(', ').length)).toEqual([49, 48, 42, 48, 38, 32, 42, 23, 42, 40, 40, 30, 38, 14, 51, 26, 37, 59, 117]);
    expect(de((p) => p.ingredientesCompletos.includes('*') !== !!p.ingredientesNota)).toEqual([]);
    // Anua y Madeca no declaran piel: vacío, nunca «todo tipo».
    expect(de((p) => !p.piel.length)).toEqual(['anua-niacinamide-txa-serum', 'centellian24-madeca-cream-time-reverse']);
    expect(de((p) => p.piel.includes('todo tipo') && p.piel.length > 1)).toEqual([]);
    expect(de((p) => !!p.proteccion !== (p.categoria === 'proteccion-solar'))).toEqual([]);
    expect(de((p) => p.duracionAbierto && !/^\d+ meses$/.test(p.duracionAbierto))).toEqual([]);
    // Las fuentes y las notas de trabajo no se publican.
    expect(JSON.stringify(BELLEZA)).not.toMatch(/https?:|www\.|no hallad|"(fuentes|url|estado|nota)"/i);
    expect(JSON.stringify(BELLEZA)).not.toContain('dralthea-345-relief-cream/galeria-2');
  });
  it('un dato «no hallado» o una piel inventada no llegan a la tienda', () => {
    const [p] = leerBelleza({ productos: [{ slug: 'a', nombre: 'A', precios: { unidad: 3, caja6: 2, caja12: 1 }, duracionAbierto: 'no hallado', ingredientesCompletos: 5, tamano: 'No hallado', piel: ['Todo tipo de piel', 'todo tipo', 'marciana', 'seca'] }] }).productos;
    expect(p).toMatchObject({ duracionAbierto: '', ingredientesCompletos: '', ingredientesNota: '', tamano: '', proteccion: '', modoUso: null, piel: ['todo tipo', 'seca'] });
  });
  it('cada producto dice qué es, y para qué sirve solo con palabras de su ficha', () => {
    const libres = new Set('para que con sin lleva sirve ayuda pensado incluso sobre todo tipo uso diario'.split(' '));
    const raiz = (w: string) => w.slice(0, Math.max(4, w.length - 3));
    for (const p of productos) {
      expect(p.tipoProducto, p.slug).toMatch(/^\p{Lu}/u);
      const ficha = normalizar([p.nombre, p.modoUso, ...p.datos, ...p.ingredientes, p.categoria.replace('-', ' '), p.textura, p.paso].join(' '));
      const ajenas = normalizar(`${p.tipoProducto} ${p.paraQue} ${p.paraQueCorto} ${p.distinto} ${p.seSiente} ${p.usoCorto}`).split(/[^a-z0-9+]+/).filter((w) => w.length > 3 && !libres.has(w) && !ficha.includes(raiz(w)));
      expect(ajenas, p.slug).toEqual([]);
      expect(p.paraQue.length, p.slug).toBeLessThanOrEqual(110);
      // La de la tarjeta entra en una línea o dos, y no promete más que la larga.
      expect(p.paraQueCorto.length, p.slug).toBeLessThanOrEqual(28);
      // Arriba en la ficha: cómo se usa, siempre y en corto; qué se siente, solo si la ficha lo dice.
      expect([!!p.usoCorto, p.usoCorto.length <= 130, p.seSiente.length <= 60], p.slug).toEqual([true, true, true]);
      expect(!!p.paraQueCorto, p.slug).toBe(!!p.paraQue);
      // «¿Cuál elegir?»: donde hay dos o más, cada uno dice en qué se diferencia, y ninguno repite a otro.
      const suyos = productos.filter((o) => o.categoria === p.categoria);
      expect([!!p.distinto, suyos.filter((o) => o.distinto === p.distinto).length], p.slug).toEqual([suyos.length > 1, 1]);
      expect(p.distinto, p.slug).not.toMatch(/cura|elimina|trata|borra/i);
      expect(p.paraQueCorto, p.slug).not.toMatch(/cura|elimina|trata|borra/i);
    }
    expect(productos.filter((p) => !p.paraQue).map((p) => p.slug)).toEqual(['medicube-pdrn-collagen-capsule-cream']);
  });
  it('con retinoide o ácido exfoliante en la ficha, «todo tipo de piel» va con el aviso de la marca', () => {
    const fuerte = /retina|retino|\bAHA\b|\bBHA\b|\bPHA\b|glic[oó]lico|salic[ií]lico|l[aá]ctico|mand[eé]lico|exfolia/i;
    const con = productos.filter((p) => fuerte.test([...p.datos, ...p.ingredientes, p.modoUso].join(' ')));
    expect(con.map((p) => [p.slug, p.piel])).toEqual([['celimax-retinal-shot-booster', ['todo tipo']], ['centellian24-madeca-cream-time-reverse', []]]);
    const avisan = productos.filter((p) => p.avisoSensible);
    expect(avisan.map((p) => p.slug)).toEqual(['celimax-retinal-shot-booster']);
    for (const p of avisan) expect(p.datos).toContain(p.avisoSensible);
  });
  it('sus categorías, texturas e ingredientes existen en tienda.json', () => {
    const { tienda } = leerTienda(TIENDA);
    const de = (l: { slug: string }[]) => new Set(l.map((x) => x.slug));
    const cat = de(tienda.categorias), tex = de(tienda.texturas), ing = de(tienda.ingredientes), mar = de(tienda.marcas);
    for (const p of productos) {
      expect(cat.has(p.categoria), p.slug).toBe(true);
      expect(tex.has(p.textura), p.slug).toBe(true);
      expect(mar.has(aSlug(p.marca)), p.slug).toBe(true);
      expect(p.ingredientesSlugs.filter((i) => !ing.has(i)), p.slug).toEqual([]);
    }
  });
  it('nada de lo editable usa palabras prohibidas', () => {
    const todo = JSON.stringify([BELLEZA, { ...TIENDA, perfumes: null }]);
    for (const w of [/\bnso\b/i, /digemid/i, /aromastudio(?!pe\.com)/i /* el dominio real sí */, /m[aá]s vendid/i, /[uú]ltima llamada/i, /dupe/i, /inspirad[oa] en/i, /huele igual/i, /distribuidor oficial/i, /\bcosto\b(?! de envío|-envio)|\bmargen\b/i /* el del envío sí se dice */, /corean|\bcorea\b|k-?beauty/i, /\p{Extended_Pictographic}/u]) {
      expect(todo.match(w), String(w)).toBeNull();
    }
  });
});

describe('leerBelleza con datos incompletos', () => {
  it('omite lo que no se puede vender y completa el resto', () => {
    const { productos, avisos } = leerBelleza({ productos: [
      { slug: 'a', nombre: 'A', precios: { caja6: 10, caja12: 9 } },
      { slug: 'b', nombre: 'B', precios: { caja6: 10 } },
      { slug: 'a', nombre: 'Repetido', precios: { caja6: 1, caja12: 1 } },
      null, 'texto', { nombre: 'sin slug' },
    ] });
    expect(productos.map((p) => p.slug)).toEqual(['a']);
    expect(productos[0]).toMatchObject({ nombreCorto: 'A', paso: 'tratar', datos: [], galeria: [], modoUso: null, visible: true });
    expect(productos[0].recorte.src).toBe(IMAGEN_RESPALDO);
    expect(productos[0]).toMatchObject({ venta: 'consultar', precios: { unidad: null, caja6: 10, caja12: 9 } }); // sin precio de 1 no se vende: se consulta
    expect(avisos.length).toBeGreaterThanOrEqual(5);
  });
  it('solo se vende directo con precios que bajan de 1 a 6 a 12', () => {
    const de = (precios: object, venta?: string) => leerBelleza({ productos: [{ slug: 'a', nombre: 'A', precios, venta }] }).productos[0].venta;
    expect(de({ unidad: 11, caja6: 10, caja12: 9 })).toBe('directa');
    expect(de({ unidad: 11, caja6: 10, caja12: 9 }, 'consultar')).toBe('consultar');
    for (const p of [{ unidad: 9, caja6: 10, caja12: 9 }, { unidad: 12, caja6: 10, caja12: 11 }, { unidad: 0, caja6: 10, caja12: 9 }, { unidad: '11', caja6: 10, caja12: 9 }]) expect(de(p, 'directa')).toBe('consultar');
  });
  it('un archivo que no es lista no rompe nada', () => {
    for (const x of [null, 3, 'x', {}, { productos: 'x' }]) expect(leerBelleza(x).productos).toEqual([]);
  });
});

describe('leerTienda', () => {
  const base = leerTienda(TIENDA).tienda;
  it('tienda.json está completo', () => {
    expect(leerTienda(TIENDA).avisos).toEqual([]);
    // El menú y el pie solo llevan a páginas que se quedan.
    const destinos = [...base.menu, ...base.menuAparte, ...base.pie.flatMap((c) => c.enlaces)].map((e) => e.destino);
    expect(destinos.filter((d) => /arma-tu-caja|rutina|textura|ingrediente|marcas|comparar/.test(d))).toEqual([]);
    expect(base.menu.map((e) => e.texto)).toEqual(['Ver todo', 'Protección solar', 'Sérums', 'Cremas', 'Limpieza', 'Tónicos', 'Mascarillas', 'Perfumes']);
    expect(base.menu.slice(1).map((e) => e.destino.split('/').pop())).toEqual(base.categorias.map((c) => c.slug));
    for (const p of PAGINAS) expect(base.paginas[p].secciones.length, p).toBeGreaterThan(0);
  });
  it('si falta una clave usa el respaldo', () => {
    const { tienda, avisos } = leerTienda({ textos: { agregar: 'Otro' }, paginas: { inicio: { secciones: [{ id: 'portada', titulo: 'Nuevo' }] } } }, base);
    expect(tienda.textos['agregar']).toBe('Otro');
    expect(tienda.textos['consultar']).toBe(base.textos['consultar']);
    expect(tienda.categorias).toEqual(base.categorias);
    // El JSON manda en qué secciones hay; lo que no trae cada una se completa.
    expect(tienda.paginas.inicio.secciones.map((s) => s.id)).toEqual(['portada']);
    expect(tienda.paginas.inicio.secciones[0].titulo).toBe('Nuevo');
    expect(tienda.paginas.inicio.secciones[0].acciones).toEqual(base.paginas.inicio.secciones[0].acciones);
    expect(tienda.paginas.ayuda).toEqual(base.paginas.ayuda);
    expect(avisos.length).toBeGreaterThan(5);
  });
  it('aguanta tipos equivocados e imágenes sin src', () => {
    const { tienda } = leerTienda({ menu: 'x', categorias: [1, null, { slug: 'z' }], paginas: { inicio: { secciones: [{ id: 'q', titulo: 5, imagenes: { a: { alt: 'x' } }, items: 'no' }] } }, redes: [{ id: 'm', url: 'javascript:alert(1)' }] });
    expect(tienda.categorias).toMatchObject([{ slug: 'z', nombre: 'z', visible: true }]);
    expect(tienda.paginas.inicio.secciones[0]).toMatchObject({ id: 'q', titulo: '', imagenes: {}, items: [], visible: true });
    expect(tienda.redes).toEqual([]);
    expect(leerTienda(null).tienda).toEqual(tiendaMinima());
  });
  it('el archivo público no lleva notas internas (van en PENDIENTES_DUENO.md)', () => {
    const conNota = Object.entries(base.paginas).flatMap(([p, x]) => x.secciones.filter((s) => s.pendiente).map((s) => `${p}/${s.id}`));
    expect(conNota).toEqual([]);
  });
  it('lo pendiente del dueño nunca se muestra', () => {
    const { tienda } = leerTienda({ paginas: { legales: { secciones: [{ id: 'empresa', visible: true, pendiente: 'RUC' }] } } });
    expect(tienda.paginas.legales.secciones[0].visible).toBe(false);
    expect(base.paginas.legales.secciones.filter((s) => s.visible).map((s) => s.id)).toEqual(['empresa']);
  });
});

describe('resolverEnlace', () => {
  it('distingue rutas, WhatsApp y externos, y no acepta esquemas raros', () => {
    expect(resolverEnlace({ texto: 'a', destino: '/catalogo?tipo=perfume&q=yara#lista' })).toMatchObject({ interna: true, ruta: '/catalogo', parametros: { tipo: 'perfume', q: 'yara' }, ancla: 'lista' });
    expect(resolverEnlace({ texto: 'a', destino: 'whatsapp', mensaje: 'Hola' }).href).toContain('text=Hola');
    expect(resolverEnlace({ texto: 'a', destino: 'https://x.pe' }).interna).toBe(false);
    expect(resolverEnlace({ texto: 'a', destino: 'javascript:alert(1)' }).href).toBe('/');
    expect(resolverEnlace({ texto: 'a', destino: '//malo.com' }).href).toBe('/');
  });
});

describe('ContenidoService', () => {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => undefined); });
  afterEach(() => { vi.restoreAllMocks(); TestBed.resetTestingModule(); });

  it('pinta al instante con la copia compilada y toma la publicada', () => {
    const { http } = montar();
    const c = TestBed.inject(ContenidoService);
    expect(c.belleza().length).toBe(19);
    expect(c.estado()).toBe('cargando');
    http.expectOne('contenido/tienda.json').flush({ ...TIENDA, textos: { agregar: 'Meter' } });
    http.expectOne('contenido/belleza.json').flush({ productos: BELLEZA.productos.map((p, i) => ({ ...p, visible: i !== 0 })) });
    expect(c.estado()).toBe('listo');
    expect(c.t('agregar')).toBe('Meter');
    expect(c.t('no_existe', 'Respaldo')).toBe('Respaldo');
    expect(c.belleza().length).toBe(18);
    expect(c.producto(BELLEZA.productos[0].slug)).toBeNull();
  });
  it('si los archivos fallan (o llega el HTML de la página) sigue con la copia', () => {
    const { http } = montar();
    const c = TestBed.inject(ContenidoService);
    http.expectOne('contenido/tienda.json').flush('no', { status: 500, statusText: 'x' });
    http.expectOne('contenido/tienda.json').flush('no', { status: 500, statusText: 'x' });
    http.expectOne('contenido/belleza.json').flush({ productos: [] });
    expect(c.estado()).toBe('respaldo');
    expect(c.belleza().length).toBe(19);
    expect(c.secciones('inicio').length).toBeGreaterThan(5);
    expect(c.seccion('inicio', 'inventada')).toMatchObject({ visible: false, titulo: '' });
  });
});
