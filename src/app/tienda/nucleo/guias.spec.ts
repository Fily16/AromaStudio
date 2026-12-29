import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { BuscadorService } from './buscador.service';
import { ContenidoService } from './contenido.service';
import { FavoritosService } from './favoritos.service';
import { GananciaService, calcularGanancia } from './ganancia.service';
import { montar } from './pruebas.ayuda';

const TOCOBO = 'tocobo-cica-cooling-sun-stick';
afterEach(() => { vi.useRealTimers(); TestBed.resetTestingModule(); });

describe('GananciaService', () => {
  it('sin precio de venta no hay ganancia; con precio, sí, y la pérdida se muestra', () => {
    montar();
    const p = TestBed.inject(ContenidoService).producto(TOCOBO)!;
    const de = (cantidad: number, precioVenta: number | null) => calcularGanancia([{ producto: p, cantidad, precioVenta }], cantidad >= 12 ? 12 : 6);
    expect(de(6, null)).toMatchObject({ inversion: 354, ingreso: null, ganancia: null, porcentaje: null, faltanPrecios: 1 });
    expect(de(6, 80)).toMatchObject({ inversion: 354, ingreso: 480, ganancia: 126, porcentaje: 36 });
    expect(de(12, 80)).toMatchObject({ inversion: 648, ingreso: 960, ganancia: 312 });
    expect(de(12, 40).ganancia).toBe(-168);
  });
  it('entiende lo que se escribe y recuerda el producto elegido', () => {
    montar();
    const g = TestBed.inject(GananciaService);
    g.elegirProducto(TOCOBO); g.escribirPrecio(TOCOBO, '75,50');
    expect([g.producto()?.slug, g.precios()[TOCOBO]]).toEqual([TOCOBO, 75.5]);
    g.escribirPrecio(TOCOBO, 'abc');
    expect(g.precios()[TOCOBO]).toBeNull();
  });
  it('de la bolsa: usa el precio que rige hoy', () => {
    montar();
    const g = TestBed.inject(GananciaService), b = TestBed.inject(BolsaBellezaService);
    b.agregar(TOCOBO, 5); g.escribirPrecio(TOCOBO, 80);
    expect(g.deBolsa()).toMatchObject({ unidades: 5, inversion: 320, ingreso: 400, ganancia: 80 });
    b.agregar(TOCOBO);
    expect(g.deBolsa()).toMatchObject({ unidades: 6, inversion: 354, ganancia: 126 });
  });
});

describe('Favoritos', () => {
  it('guarda favoritos y no los borra si el backend no respondió', () => {
    montar({ productos: NEVER });
    localStorage.setItem('nurevia_favoritos_v1', '["perfume:1","basura",3]');
    const f = TestBed.inject(FavoritosService);
    expect([f.total(), f.tiene('perfume:1')]).toEqual([0, true]);
    expect(f.alternar(`belleza:${TOCOBO}`)).toBe(true);
    expect(f.productos().map((v) => v.clave)).toEqual([`belleza:${TOCOBO}`]);
    expect(JSON.parse(localStorage.getItem('nurevia_favoritos_v1')!)).toEqual([`belleza:${TOCOBO}`, 'perfume:1']);
    expect(f.alternar(`belleza:${TOCOBO}`)).toBe(false);
  });
});

describe('BuscadorService', () => {
  it('resultados y atajos al escribir; un solo evento Search al dejar de escribir', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    montar();
    const b = TestBed.inject(BuscadorService), app = TestBed.inject(ApplicationRef);
    const track = vi.fn(); (window as any).ttq = { track };
    b.escribir('n');
    expect([b.activo(), b.productos().length]).toEqual([false, 0]);
    for (const t of ['nia', 'niacin', 'niacinamida']) { b.escribir(t); app.tick(); vi.advanceTimersByTime(200); }
    expect(b.total()).toBe(7);
    expect(b.atajos()[0]).toMatchObject({ tipo: 'ingrediente', ruta: ['/catalogo'], parametros: { ingrediente: 'niacinamida' }, detalle: '7 productos' });
    vi.advanceTimersByTime(1000);
    expect(track.mock.calls).toEqual([['Search', { query: 'niacinamida', content_type: 'product' }]]);
    delete (window as any).ttq;
    b.escribir('qwerty');
    expect(b.sinResultados()).toBe(true);
  });
});
