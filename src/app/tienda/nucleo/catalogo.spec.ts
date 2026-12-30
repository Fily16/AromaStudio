import { Location } from '@angular/common';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, of, throwError } from 'rxjs';
import { CatalogoService, ListadoCatalogo, codigoComparable } from './catalogo.service';
import { ContenidoService } from './contenido.service';
import TIENDA from '../../../../public/contenido/tienda.json';
import { IMAGEN_RESPALDO } from './validar-contenido';
import { FILTROS_VACIOS, filtrosAUrl, filtrosDesdeUrl } from './filtros';
import { marcaVisible, nombreVisible, destinoBanner, perfilOlfativo, variantesDe, similaresDe } from './perfumes';
import { Banner } from '../../models/api.models';
import { montar, perfume, enConsulta } from './pruebas.ayuda';

afterEach(() => TestBed.resetTestingModule());

describe('CatalogoService: lista única', () => {
  it('une belleza y perfumes con el mismo tipo de vista', () => {
    montar({ productos: of([perfume(1), perfume(2, { wholesalePricePen: null })]), stock: { 1: 5 } });
    const c = TestBed.inject(CatalogoService);
    expect(c.productos().length).toBe(20); // el 2 no tiene precio: no se muestra
    expect(c.bellezaPorSlug('tocobo-cica-cooling-sun-stick')).toMatchObject({
      ruta: ['/belleza', 'tocobo-cica-cooling-sun-stick'], estado: 'disponible', comprable: true,
      tipoProducto: 'Protector solar en barra', paraQue: 'Protección solar SPF50+ PA++++.',
      precio: { valor: 64, texto: 'S/ 64', explicacion: 'por unidad', nota: 'S/ 59 cada uno desde 6', lineas: [{ valor: 64 }, { valor: 59 }, { valor: 54 }] }, accion: { tipo: 'agregar', texto: 'Agregar', habilitada: true },
    });
    expect(c.perfumePorId(1)).toMatchObject({ ruta: ['/producto', 1], estado: 'inmediata', tipoProducto: 'Perfume', precio: { valor: 105, nota: '' }, categoria: 'perfumes' });
  });
  it('la belleza se ve aunque el backend no responda o falle', () => {
    montar({ productos: NEVER });
    const c = TestBed.inject(CatalogoService);
    expect(c.estadoPerfumes()).toBe('cargando');
    expect(c.productos().length).toBe(19);
    TestBed.resetTestingModule();
    montar({ productos: throwError(() => new Error('caído')) });
    const d = TestBed.inject(CatalogoService);
    expect(d.estadoPerfumes()).toBe('error');
    expect(d.productos().length).toBe(19);
    expect(d.buscar('protector').length).toBeGreaterThan(0);
  });
  it('reintenta después de un fallo', () => {
    let veces = 0;
    montar({ api: { getProducts: () => (++veces === 1 ? throwError(() => new Error('x')) : of([perfume(1)])) } });
    const c = TestBed.inject(CatalogoService);
    expect(c.estadoPerfumes()).toBe('error');
    c.reintentar();
    expect(c.estadoPerfumes()).toBe('listo');
    expect(c.perfumes().length).toBe(1);
  });
  it('con el mismo código de barras manda el backend y no se duplica', () => {
    const b = 'beautyofjoseon-relief-sun';
    montar({ productos: of([perfume(7, { gtin: '08809782555508', stockPricePen: 80 })]), stock: { 7: 4 } });
    const c = TestBed.inject(CatalogoService);
    expect(c.productos().length).toBe(19);
    expect(c.bellezaPorSlug(b)).toMatchObject({ estado: 'inmediata', precio: { valor: 80 }, accion: { tipo: 'agregar-stock' }, nombreCorto: 'Relief Sun' });
    expect(c.paraBolsa().some((v) => v.belleza!.slug === b)).toBe(false);
    expect(codigoComparable('0880-1')).toBe('8801');
  });
});

describe('CatalogoService: canales de perfumes', () => {
  const caso = (stock: number, abierto: boolean, extra = {}) => {
    TestBed.resetTestingModule();
    montar({ productos: of([perfume(1, extra)]), stock: { 1: stock }, abierto });
    return TestBed.inject(CatalogoService).perfumePorId(1)!;
  };
  it('stock: precio de entrega inmediata, no depende del plazo', () => {
    expect(caso(5, false)).toMatchObject({ estado: 'inmediata', comprable: true, precio: { valor: 105 }, pocasUnidades: false });
    expect(caso(3, false)).toMatchObject({ pocasUnidades: true, estadoTexto: 'Últimas unidades' });
    expect(caso(5, true).canales.map((c) => [c.canal, c.precio, c.disponible, c.tope, c.minimo])).toEqual([
      ['STOCK', 105, true, 5, 1], ['CONSOLIDADO', 90, true, null, 3],
    ]);
  });
  it('encargo: abierto se puede, cerrado no', () => {
    expect(caso(0, true)).toMatchObject({ estado: 'encargo', comprable: true, precio: { valor: 90 } });
    expect(caso(0, false)).toMatchObject({ estado: 'encargo-cerrado', comprable: false, accion: { tipo: 'esperar', habilitada: false } });
  });
  it('en stock pero sin precio de stock: solo encargo', () => {
    expect(caso(5, true, { stockPricePen: null })).toMatchObject({ estado: 'encargo' });
  });
  it('precio tachado solo si es mayor de verdad', () => {
    expect(caso(0, true, { retailPricePen: 60 }).precio).toMatchObject({ antes: null, ahorroPct: null });
    expect(caso(0, true, { retailPricePen: 180 }).precio).toMatchObject({ antes: 180, ahorroPct: 50 });
    expect(caso(0, true, { retailPricePen: 150.83 }).precio).toMatchObject({ antes: null, ahorroPct: null }); // calculado, no escrito a mano
  });
  it('usa el recorte propio solo mientras el panel tenga la misma foto', () => {
    const [id, r] = Object.entries(TIENDA.perfumes.recortes)[0] as [string, { fotoPanel: string; ancho: number; alto: number }];
    montar({ productos: of([perfume(+id, { imageUrl: r.fotoPanel || null }), perfume(1, { imageUrl: null })]) });
    let c = TestBed.inject(CatalogoService);
    expect(c.perfumePorId(+id)!.imagen).toMatchObject({ src: `contenido/img/perfumes/${id}.webp`, ancho: r.ancho, alto: r.alto });
    expect(c.perfumePorId(1)!.imagen.src).toBe(IMAGEN_RESPALDO);
    TestBed.resetTestingModule();
    montar({ productos: of([perfume(+id, { imageUrl: 'https://x.pe/nueva.jpg' })]) });
    c = TestBed.inject(CatalogoService);
    expect(c.perfumePorId(+id)!.imagen.src).toMatch(/^https:\/\/(?!images\.weserv).*nueva\.jpg$/); // cdnImage lo aplica n-imagen, una sola vez
  });
  it('el encargo se cierra en vivo', () => {
    const { abierto } = montar({ productos: of([perfume(1)]) });
    const c = TestBed.inject(CatalogoService);
    expect(c.perfumePorId(1)!.estado).toBe('encargo');
    abierto.set(false);
    expect(c.perfumePorId(1)!.estado).toBe('encargo-cerrado');
  });
  it('destacados: primero lo comprable y nunca el 506', () => {
    montar({ productos: of([perfume(506, { name: 'Khamrah Dukhan' }), perfume(1, { name: 'Yara' }), perfume(2)]), stock: { 506: 2, 2: 1 }, abierto: false });
    expect(TestBed.inject(CatalogoService).destacadosPerfumes().map((v) => v.perfume!.id)).toEqual([2, 1]);
  });
});

describe('búsqueda y derivados', () => {
  it('busca sin tildes, por ingrediente, marca, categoría y código', () => {
    montar({ productos: of([perfume(1, { name: 'Yara', notesBase: 'vanilla' })]) });
    const c = TestBed.inject(CatalogoService);
    expect(c.buscar('acido hialuronico').length).toBe(5);
    expect(c.buscar('ÁCIDO HIALURÓNICO').length).toBe(5);
    expect(c.buscar('barras').length).toBeGreaterThanOrEqual(3);
    expect(c.buscar('protector solar').filter((v) => v.categoria === 'proteccion-solar').length).toBe(6);
    expect(c.buscar('dr althea')[0].marca).toBe('Dr.Althea');
    expect(c.buscar('8809782555508')[0].nombreCorto).toBe('Relief Sun');
    expect(c.buscar('yara')[0].clave).toBe('perfume:1');
    expect(c.buscar('vainilla').map((v) => v.clave)).toEqual(['perfume:1']);
    expect(c.buscar('zzz')).toEqual([]);
    expect(c.buscar('  ')).toEqual([]);
  });
  it('marcas, categorías, texturas e ingredientes salen de los productos', () => {
    montar({ productos: of([perfume(1, { brand: 'Lattafa - Pride' }), perfume(2, { brand: 'Sin marca' })]) });
    const c = TestBed.inject(CatalogoService);
    expect(c.marca('skin1004')).toMatchObject({ belleza: 6, perfumes: 0 });
    expect(c.marca('lattafa')).toMatchObject({ nombre: 'Lattafa', perfumes: 1 });
    expect(c.marcas().length).toBe(9);
    expect(c.categorias().reduce((s, x) => s + x.total, 0)).toBe(21);
    expect(c.texturas().reduce((s, x) => s + x.total, 0)).toBe(19);
    const n = c.ingrediente('niacinamida')!;
    expect(n.total).toBe(7);
    expect(new Set(n.citas.map((x) => x.slug)).size).toBe(7);
    // Todo ingrediente tiene su frase en cada ficha que dice llevarlo.
    for (const i of c.ingredientes()) expect(new Set(i.citas.map((x) => x.slug)).size, i.slug).toBe(i.total);
    expect(c.ingrediente('uranio')).toBeNull();
  });
  it('complementos: uno de cada otro paso', () => {
    montar();
    const c = TestBed.inject(CatalogoService);
    const v = c.bellezaPorSlug('anua-niacinamide-txa-serum')!;
    expect(c.complementos(v).map((x) => x.belleza!.paso)).toEqual(['limpiar', 'hidratar', 'proteger']);
    expect(c.similares(v, 4).every((x) => x.clave !== v.clave)).toBe(true);
    expect(c.similares(v, 1)[0].categoria).toBe('serums');
  });
});

describe('filtros y dirección', () => {
  it('van y vuelven de la dirección', () => {
    const f = { ...FILTROS_VACIOS, texto: 'crema', pasos: ['tratar' as const], marcas: ['anua', 'celimax'], precioMax: 80, orden: 'precio-asc' as const, disponibilidad: 'inmediata' as const };
    expect(filtrosDesdeUrl(filtrosAUrl(f))).toEqual(f);
    expect(filtrosAUrl(FILTROS_VACIOS)).toEqual({});
  });
  it('acepta los enlaces antiguos e ignora basura', () => {
    expect(filtrosDesdeUrl({ brand: 'Lattafa', category: 'men', family: 'floral', q: 'yara' })).toMatchObject({ marcas: ['lattafa'], genero: 'men', familias: ['floral'], texto: 'yara' });
    expect(filtrosDesdeUrl({ category: 'all', paso: 'x', orden: 'x', min: 'x', tipo: 'x' })).toEqual(FILTROS_VACIOS);
  });

  @Component({ template: '', providers: [ListadoCatalogo] })
  class Pagina { lista = inject(ListadoCatalogo); constructor() { this.lista.conectarUrl(); } }

  const espera = () => new Promise((r) => setTimeout(r, 30));
  async function pagina(url: string) {
    montar({
      productos: of([perfume(1, { category: 'men', olfactiveFamily: 'floral', seasons: 'verano' }), perfume(2)]), stock: { 1: 2 }, abierto: false,
      providers: [provideRouter([{ path: 'catalogo', component: Pagina }])],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    const h = await RouterTestingHarness.create();
    return (await h.navigateByUrl(url, Pagina)).lista;
  }
  it('lee la dirección, filtra y la actualiza', async () => {
    const l = await pagina('/catalogo?paso=tratar&ingrediente=niacinamida');
    expect(l.resultados().map((v) => v.nombreCorto)).toEqual(['Niacinamide 10% + TXA 4%', 'Tone Brightening Capsule Ampoule']);
    expect(l.facetas().ingredientes.find((o) => o.slug === 'arbutina')!.total).toBe(1);
    l.alternar('marcas', 'anua');
    await espera();
    expect(l.total()).toBe(1);
    expect(TestBed.inject(Router).url).toContain('marca=anua');
    l.etiquetas().find((e) => e.nombre === 'Tratar')!.quitar();
    expect(l.filtros().pasos).toEqual([]);
    l.limpiar();
    expect(l.activos()).toBe(0);
    expect(l.total()).toBe(21);
  });
  it('al escribir rápido queda lo último, en pantalla y en la dirección', async () => {
    const l = await pagina('/catalogo');
    for (const texto of ['c', 'cr', 'cre', 'crema']) { l.cambiar({ texto }); await Promise.resolve(); }
    await espera();
    expect(l.filtros().texto).toBe('crema');
    expect(TestBed.inject(Router).url).toBe('/catalogo?q=crema');
  });
  it('«atrás» deshace el último filtro; escribir deja un solo paso', async () => {
    const l = await pagina('/catalogo');
    const atras = async () => { TestBed.inject(Location).back(); await espera(); };
    l.alternar('marcas', 'anua'); await espera();
    l.alternar('pasos', 'tratar'); await espera();
    for (const texto of ['n', 'ni', 'nia']) { l.cambiar({ texto }); await espera(); }
    await atras();
    expect([l.filtros().texto, l.filtros().pasos, l.filtros().marcas]).toEqual(['', ['tratar'], ['anua']]);
    await atras();
    expect([l.filtros().pasos, l.filtros().marcas]).toEqual([[], ['anua']]);
    await atras();
    expect([l.activos(), TestBed.inject(Router).url]).toEqual([0, '/catalogo']);
  });
  it('escribir rápido también deja un paso para volver', async () => {
    const l = await pagina('/catalogo');
    for (const texto of ['c', 'cr', 'crema']) { l.cambiar({ texto }); await Promise.resolve(); }
    await espera();
    TestBed.inject(Location).back(); await espera();
    expect([l.filtros().texto, TestBed.inject(Router).url]).toEqual(['', '/catalogo']);
  });
  it('ordena y filtra por el precio de 1 unidad; lo que se consulta va al final y no entra en un rango', async () => {
    const l = await pagina('/catalogo'); enConsulta('centellian24-madeca-cream-time-reverse');
    for (const orden of ['precio-asc', 'precio-desc'] as const) {
      l.cambiar({ tipo: 'belleza', orden });
      const p = l.resultados().map((v) => v.precio.valor);
      expect(p.at(-1), orden).toBeNull();
      const con = p.slice(0, -1) as number[];
      expect(con, orden).toEqual([...con].sort((a, b) => (orden === 'precio-asc' ? a - b : b - a)));
    }
    l.cambiar({ precioMin: 100, precioMax: 500 });
    expect(l.resultados().every((v) => v.precio.valor! >= 100)).toBe(true);
  });
  it('por ingrediente desde la dirección, con su etiqueta y con un ingrediente que no existe', async () => {
    const l = await pagina('/catalogo?ingrediente=niacinamida');
    expect(l.total()).toBe(7);
    expect(l.etiquetas().map((e) => e.nombre)).toEqual(['Niacinamida']);
    l.etiquetas()[0].quitar();
    await espera();
    expect([l.total(), TestBed.inject(Router).url]).toEqual([21, '/catalogo']);
    TestBed.resetTestingModule();
    expect((await pagina('/catalogo?ingrediente=uranio')).total()).toBe(0);
  });
  it('disponibilidad, género, familia, estación, precio y orden', async () => {
    const l = await pagina('/catalogo?category=men');
    expect(l.resultados().map((v) => v.clave)).toEqual(['perfume:1']);
    l.limpiar();
    l.cambiar({ disponibilidad: 'inmediata' });
    expect(l.total()).toBe(20); // 19 de belleza y 1 perfume
    l.cambiar({ disponibilidad: 'encargo' });
    expect(l.resultados().map((v) => v.clave)).toEqual(['perfume:2']);
    l.cambiar({ ...FILTROS_VACIOS, familias: ['floral'], estaciones: ['verano'] });
    expect(l.total()).toBe(1);
    l.cambiar({ ...FILTROS_VACIOS, precioMax: 66, orden: 'precio-desc' });
    expect(l.resultados().map((v) => v.precio.valor)).toEqual([66, 64]);
    l.cambiar({ ...FILTROS_VACIOS, disponibilidad: 'promos' });
    expect(l.verPromociones()).toBe(true);
  });
  it('el filtro fijo de la página no se pierde al limpiar', async () => {
    const l = await pagina('/catalogo');
    l.base.set({ categorias: ['serums'] });
    l.limpiar();
    expect(l.total()).toBe(4);
    expect(l.activos()).toBe(0);
  });
});

describe('perfumes: funciones puras', () => {
  it('nombres del panel: arregla lo roto al mostrar y no toca lo que se envía', () => {
    const casos: [string, string][] = [
      ['9 PM Rebel (TESTER))', '9 PM Rebel (tester)'], ['ODYSSEY CANDEE', 'Odyssey Candee'], ['NICHE EMARATI GHINWA', 'Niche Emarati Ghinwa'],
      ['Hawas Ice for Him Eau de Parfum ', 'Hawas Ice for Him Eau de Parfum'], ['((Yara  Moi )', '(Yara Moi)'], ['Asad ) Bourbon', 'Asad Bourbon'],
      ['CLUB DE NUIT EDP (TESTER)', 'Club De Nuit EDP (tester)'], ['Supremacy Gala W (tester)', 'Supremacy Gala W (tester)'],
      // Lo que podría ser a propósito o es ortografía del panel, queda igual.
      ['Tubbes Bubble Gum U', 'Tubbes Bubble Gum U'], ['9 Pm', '9 Pm'], ['CK One', 'CK One'], ['212 VIP', '212 VIP'], ['', ''],
    ];
    for (const [crudo, visto] of casos) expect(nombreVisible(crudo)).toBe(visto);
    expect(['LATTAFA', 'ARMAF - NICHE', 'MAC', 'Lattafa', 'SKIN1004'].map(marcaVisible)).toEqual(['Lattafa', 'Armaf', 'MAC', 'Lattafa', 'SKIN1004']);
    const p = perfume(7, { brand: 'AFNAN', name: '9 PM Rebel (TESTER))' });
    montar({ productos: of([p]) });
    const v = TestBed.inject(CatalogoService).perfumePorId(7)!;
    expect([v.marca, v.nombre, v.nombreCorto, v.imagen.alt]).toEqual(['Afnan', '9 PM Rebel (tester)', '9 PM Rebel (tester)', 'Afnan 9 PM Rebel (tester)']);
    expect([v.perfume!.name, v.perfume!.brand]).toEqual(['9 PM Rebel (TESTER))', 'AFNAN']);
  });
  it('variantes, similares, perfil y banners', () => {
    const a = perfume(1, { name: 'Yara', ml: 100 }), b = perfume(2, { name: 'yara ', ml: 50 }), c = perfume(3, { brand: 'Armaf', category: 'men' });
    expect(variantesDe(a, [a, b, c]).map((p) => p.ml)).toEqual([50, 100]);
    expect(similaresDe(a, [a, b, c], [2])).toEqual([]);
    expect(perfilOlfativo(null)).toMatchObject({ tieneNotas: false, tienePerfil: false });
    expect(perfilOlfativo(perfume(1, { seasons: 'invierno,primavera' })).estaciones.map((e) => e.slug)).toEqual(['primavera', 'invierno']);
    const ban = (linkType: string, linkValue: string) => destinoBanner({ linkType, linkValue } as Banner);
    expect(ban('product', '9').ruta).toEqual(['/producto', '9']);
    expect(ban('category', 'all').parametros).toEqual({});
    expect(ban('category', 'women').parametros).toEqual({ category: 'women' });
    expect(ban('search', 'goal').parametros).toEqual({ q: 'goal' });
    expect(ban('url', 'https://x.pe').externo).toBe('https://x.pe');
    expect(ban('url', 'javascript:1').externo).toBeUndefined();
  });
  it('el contenido no depende del catálogo de perfumes', () => {
    montar({ productos: NEVER });
    expect(TestBed.inject(ContenidoService).belleza().length).toBe(19);
  });
});
