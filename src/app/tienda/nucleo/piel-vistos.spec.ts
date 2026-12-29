import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ListadoCatalogo, CatalogoService } from './catalogo.service';
import { filtrosAUrl } from './filtros';
import { PielService, rangoPiel } from './piel.service';
import { VistosService } from './vistos.service';
import { montar, perfume } from './pruebas.ayuda';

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
      const rangos = l.resultados().filter((v) => v.belleza).map((v) => rangoPiel(v.belleza, slug));
      expect(rangos, slug).toEqual([...rangos].sort((a, b) => a - b));
      expect(rangos[0], slug).toBeLessThanOrEqual(1);
      expect(claves().at(-1)).toBe('perfume:1');
    }
    expect([l.activos(), filtrosAUrl(l.filtros())]).toEqual([0, {}]);
    // Con las fichas completas: primero la que nombra esa piel, luego «todo tipo», al final las que nombran otras.
    p.elegir('sensible');
    const slugs = l.resultados().flatMap((v) => v.belleza?.slug ?? []);
    expect(slugs[0]).toBe('skin1004-centella-soothing-cream');
    const rangos = l.resultados().filter((v) => v.belleza).map((v) => rangoPiel(v.belleza, 'sensible'));
    expect([0, 1, 2, 3].map((r) => rangos.filter((x) => x === r).length)).toEqual([1, 11, 2, 5]);
    l.cambiar({ orden: 'precio-asc' });
    const precios = l.resultados().map((v) => v.precio.valor ?? Infinity);
    expect(precios).toEqual([...precios].sort((a, b) => a - b));
    l.cambiar({ orden: 'relevancia' });
    p.quitar();
    expect(claves()).toEqual(antes);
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
