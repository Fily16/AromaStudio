import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ListadoCatalogo, CatalogoService } from './catalogo.service';
import { filtrosAUrl, filtrosDesdeUrl } from './filtros';
import { NO_SE, PielService, frasePiel, rangoPiel } from './piel.service';
import { VistosService } from './vistos.service';
import { montar, perfume, enConsulta } from './pruebas.ayuda';

const TOCOBO = 'belleza:tocobo-cica-cooling-sun-stick', ANUA = 'belleza:anua-niacinamide-txa-serum';
afterEach(() => TestBed.resetTestingModule());
const conGuardado = (clave: string, valor: string) => { TestBed.resetTestingModule(); montar(); localStorage.setItem(clave, valor); };

describe('PielService', () => {
  it('se pregunta una sola vez, también si la omite', () => {
    montar();
    let p = TestBed.inject(PielService);
    expect([p.respondida(), p.piel(), p.nombre()]).toEqual([false, null, '']);
    expect(p.opciones().map((o) => o.slug)).toEqual(['grasa', 'mixta', 'normal', 'seca', 'sensible']);
    p.omitir();
    expect([p.respondida(), p.piel()]).toEqual([true, null]);
    conGuardado('nurevia_piel_v1', localStorage.getItem('nurevia_piel_v1')!);
    p = TestBed.inject(PielService);
    expect(p.respondida()).toBe(true);
    p.elegir('inventada');
    expect(p.piel()).toBeNull();
    p.elegir('mixta');
    expect([p.piel(), p.nombre()]).toEqual(['mixta', 'Piel mixta']);
    conGuardado('nurevia_piel_v1', localStorage.getItem('nurevia_piel_v1')!);
    expect(TestBed.inject(PielService).piel()).toBe('mixta');
    TestBed.inject(PielService).quitar();
    expect([TestBed.inject(PielService).piel(), TestBed.inject(PielService).respondida()]).toEqual([null, true]);
    conGuardado('nurevia_piel_v1', '{"piel":3}');
    expect(TestBed.inject(PielService).respondida()).toBe(false);
  });
  it('ordena el catálogo sin esconder nada, no toca otros órdenes ni la dirección', () => {
    montar({ productos: of([perfume(1)]), providers: [ListadoCatalogo] });
    const l = TestBed.inject(ListadoCatalogo), p = TestBed.inject(PielService);
    const claves = () => l.resultados().map((v) => v.clave);
    const antes = claves();
    for (const { slug } of p.opciones()) {
      p.elegir(slug);
      expect([...claves()].sort(), slug).toEqual([...antes].sort());
      // La que no tiene precio va al final, sea cual sea la piel.
      const rangos = l.resultados().filter((v) => v.belleza && v.comprable).map((v) => { const r = rangoPiel(v.belleza, slug); return r < 2 ? 0 : r; });
      expect(rangos, slug).toEqual([...rangos].sort((a, b) => a - b));
      expect(rangos[0], slug).toBeLessThanOrEqual(1);
      expect(claves().at(-1)).toBe('perfume:1');
    }
    expect([l.activos(), filtrosAUrl(l.filtros())]).toEqual([0, {}]);
    // Las que sirven, juntas; al final, las que nombran otras.
    p.elegir('sensible');
    const rangos = l.resultados().filter((v) => v.belleza).map((v) => rangoPiel(v.belleza, 'sensible'));
    expect(TestBed.inject(CatalogoService).buscar('piel sensible').at(-1)!.belleza!.slug).toBe('celimax-retinal-shot-booster');
    expect([0, 1, 2, 3, 4].map((r) => rangos.filter((x) => x === r).length)).toEqual([1, 10, 2, 5, 1]);
    // El que la marca pide probar antes, último de los que tienen precio.
    expect(l.resultados().filter((v) => v.belleza && v.comprable).at(-1)!.belleza!.slug).toBe('celimax-retinal-shot-booster');
    l.cambiar({ orden: 'precio-asc' });
    const precios = l.resultados().map((v) => v.precio.valor ?? Infinity);
    expect(precios).toEqual([...precios].sort((a, b) => a - b));
    l.cambiar({ orden: 'relevancia' });
    p.quitar();
    expect(claves()).toEqual(antes);
  });
  it('dice cuántos sirven y en qué orden van', () => {
    montar({ productos: of([perfume(1)]), providers: [ListadoCatalogo] });
    const l = TestBed.inject(ListadoCatalogo), p = TestBed.inject(PielService);
    const dice = (cat: string, slug: string) => { l.base.set(cat ? { categorias: [cat] } : {}); p.elegir(slug); const x = l.efectoPiel(); return x && frasePiel(x, p.nombre().toLowerCase()); };
    expect(l.efectoPiel()).toBeNull();
    expect(dice('', 'seca')).toBe('14 de 19 sirven para piel seca y van primero, del más barato al más caro.');
    expect(dice('proteccion-solar', 'seca')).toBe('Los 6 sirven para piel seca, del más barato al más caro.');
    expect(dice('cremas', 'sensible')).toBe('3 de 5 sirven para piel sensible y van primero, del más barato al más caro.');
    expect(dice('limpieza', 'mixta')).toBe('Los 2 sirven para piel mixta, del más barato al más caro.');
    expect(dice('limpieza', 'seca')).toBe('1 de 2 sirve para piel seca y va primero.');
    expect(dice('limpieza', 'sensible')).toBe('Ninguna de estas 2 fichas indica piel sensible.');
    expect(dice('tonicos', 'grasa')).toBe('Sirve para piel grasa.');
    l.cambiar({ orden: 'precio-asc' });
    expect(dice('', 'seca')).toBe('14 de 19 sirven para piel seca. La lista sigue en el orden que elegiste.');
    expect(dice('perfumes', 'seca')).toBe('');
  });
  it('con piel elegida, los que le sirven van del más barato al más caro', () => {
    montar({ providers: [ListadoCatalogo] });
    const l = TestBed.inject(ListadoCatalogo), p = TestBed.inject(PielService);
    for (const cat of ['', 'serums', 'cremas', 'proteccion-solar']) for (const slug of [NO_SE, 'grasa', 'mixta', 'normal', 'seca', 'sensible']) {
      l.base.set(cat ? { categorias: [cat] } : {}); p.elegir(slug);
      const x = l.efectoPiel()!; expect([cat, slug, x.primero, x.barato]).toEqual([cat, slug, true, true]);
    }
  });
  it('«No lo sé»: primero lo de todo tipo de piel, sin el que pide probarse antes, y se recuerda', () => {
    montar({ providers: [ListadoCatalogo] });
    const l = TestBed.inject(ListadoCatalogo), p = TestBed.inject(PielService);
    p.elegir(NO_SE);
    expect([p.piel(), p.nombre(), l.total()]).toEqual([NO_SE, 'Todo tipo de piel', 19]);
    const bien = l.resultados().map((v) => v.belleza!.piel.includes('todo tipo') && !v.belleza!.avisoSensible), n = bien.filter(Boolean).length;
    expect(bien.slice(0, n).every(Boolean)).toBe(true);
    expect(frasePiel(l.efectoPiel()!, p.nombre().toLowerCase())).toMatch(new RegExp(`^${n} de 19 sirven para todo tipo de piel`));
  });
  it('regalo: solo lo marcado para todo tipo de piel, y se puede quitar', () => {
    montar({ productos: of([perfume(1)]), providers: [ListadoCatalogo] });
    const l = TestBed.inject(ListadoCatalogo);
    l.cambiar({ todaPiel: true });
    expect([l.total(), l.resultados().every((v) => v.belleza?.piel.includes('todo tipo') && !v.belleza.avisoSensible)]).toEqual([7, true]);
    expect(l.resultados().map((v) => v.belleza!.paraQueCorto).filter((x) => /manchas|arrugas|tono|controla/.test(x))).toEqual([]);
    // Primero uno de cada cosa: los tres primeros no se repiten; con otro orden manda ese orden.
    expect(new Set(l.resultados().slice(0, 3).map((v) => v.belleza!.categoria)).size).toBe(3);
    expect([filtrosAUrl(l.filtros()), filtrosDesdeUrl({ piel: 'todo-tipo' }).todaPiel, filtrosDesdeUrl({ piel: 'seca' }).todaPiel]).toEqual([{ piel: 'todo-tipo' }, true, false]);
    expect([l.activos(), l.etiquetas().map((e) => e.nombre)]).toEqual([1, ['Para regalar']]);
    l.etiquetas()[0].quitar(); expect(l.activos()).toBe(0);
  });
  it('lo que no tiene precio va al final en cualquier orden y no se recomienda', () => {
    montar({ providers: [ListadoCatalogo] }); enConsulta('centellian24-madeca-cream-time-reverse');
    const l = TestBed.inject(ListadoCatalogo), p = TestBed.inject(PielService), c = TestBed.inject(CatalogoService), MADECA = 'belleza:centellian24-madeca-cream-time-reverse';
    for (const orden of ['relevancia', 'precio-asc', 'precio-desc', 'nuevos', 'nombre'] as const) for (const piel of ['sensible', 'seca']) {
      p.elegir(piel); l.cambiar({ orden });
      expect(l.resultados().at(-1)!.clave, orden + piel).toBe(MADECA);
    }
    expect(c.belleza().at(-1)!.clave).toBe(MADECA);
    for (const v of c.belleza()) expect([...c.similares(v, 99), ...c.complementos(v, 9)].map((x) => x.clave), v.clave).not.toContain(MADECA);
  });
});

describe('VistosService', () => {
  it('el más reciente primero, sin repetir, sin el actual y con tope', () => {
    montar({ productos: of([perfume(1)]) });
    const v = TestBed.inject(VistosService);
    v.registrar(TOCOBO); v.registrar(ANUA); v.registrar('perfume:1'); v.registrar(TOCOBO); v.registrar('basura');
    expect(v.otros().map((x) => x.clave)).toEqual([TOCOBO, 'perfume:1', ANUA]);
    expect(v.otros(TOCOBO).map((x) => x.clave)).toEqual(['perfume:1', ANUA]);
    for (const x of TestBed.inject(CatalogoService).belleza()) v.registrar(x.clave);
    expect([v.productos().length, v.otros().length]).toEqual([12, 6]);
    v.vaciar();
    expect([v.otros(), localStorage.getItem('nurevia_vistos_v1')]).toEqual([[], '[]']);
  });
  it('aguanta datos dañados y productos que ya no existen', () => {
    for (const malo of ['{', '5', '["belleza:retirado","x",7]']) {
      conGuardado('nurevia_vistos_v1', malo);
      expect(TestBed.inject(VistosService).otros()).toEqual([]);
    }
  });
});
