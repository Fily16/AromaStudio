import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { CajaService, MAX_CAJAS } from './caja.service';
import { CajasArmadasService, elegirMezcla } from './cajas-armadas.service';
import { ContenidoService } from './contenido.service';
import { CajaArmadaEditable } from './modelos';
import { montar } from './pruebas.ayuda';

const TOCOBO = 'tocobo-cica-cooling-sun-stick';
afterEach(() => TestBed.resetTestingModule());
const abrir = () => {
  montar({ productos: NEVER });
  return { s: TestBed.inject(CajasArmadasService), caja: TestBed.inject(CajaService), belleza: TestBed.inject(ContenidoService).belleza() };
};

describe('cajas ya armadas', () => {
  it('cada una tiene 6 distintos, cumple lo que promete y su total es la suma real', () => {
    const { s } = abrir();
    expect(s.cajas().length).toBeGreaterThanOrEqual(3);
    for (const c of s.cajas()) {
      expect(new Set(c.productos.map((p) => p.slug)).size, c.slug).toBe(6);
      expect(c.caja).toMatchObject({ completa: true, tamano: 6, total: c.productos.reduce((t, p) => t + p.precios.caja6, 0) });
    }
    const de = (slug: string) => s.porSlug(slug)!.productos;
    expect(new Set(de('rutina-completa').map((p) => p.paso)).size).toBe(4);
    expect(de('protectores').every((p) => p.categoria === 'proteccion-solar' && /SPF50\+/.test(p.datos.join()))).toBe(true);
    expect(de('niacinamida').every((p) => /niacinamida/i.test(p.datos.join()))).toBe(true);
    expect(new Set(de('seis-marcas').map((p) => p.marca)).size).toBe(6);
  });
  it('menor precio, lista a mano y falta de productos', () => {
    const { belleza } = abrir();
    const m = (x: Partial<CajaArmadaEditable>): CajaArmadaEditable => ({ slug: 'x', nombre: 'X', texto: '', regla: 'catalogo', categoria: '', ingrediente: '', productos: [], visible: true, ...x });
    const baratas = elegirMezcla(m({ regla: 'menor-precio' }), belleza);
    const tope = Math.max(...baratas.map((p) => p.precios.caja6));
    expect(belleza.filter((p) => !baratas.includes(p)).every((p) => p.precios.caja6 >= tope)).toBe(true);
    expect(elegirMezcla(m({ productos: Array(6).fill(TOCOBO) }), belleza)).toHaveLength(6);
    expect(elegirMezcla(m({ productos: [TOCOBO, 'retirado'] }), belleza)).toEqual([]);
    expect(elegirMezcla(m({ categoria: 'tonicos' }), belleza)).toEqual([]);
    expect(elegirMezcla(m({ regla: 'pasos' }), belleza.filter((p) => p.paso !== 'limpiar'))).toEqual([]);
  });
  it('se pone en otra caja sin tocar la que ya tenía', () => {
    const { s, caja } = abrir();
    caja.cambiarTamano(12);
    caja.agregar(TOCOBO, 3);
    const antes = JSON.stringify(caja.activa());
    expect(s.puesta('protectores')).toBeNull();
    expect(s.poner('protectores')).toEqual({ ok: true, mensaje: '«Protectores solares» está en tu pedido. Puedes cambiar lo que quieras.' });
    expect(JSON.stringify(caja.cajas()[0])).toBe(antes);
    expect([caja.cajas().length, caja.tamano(), caja.completa()]).toEqual([2, 6, true]);
    expect(caja.total()).toBe(s.porSlug('protectores')!.caja.total);
    expect(s.puesta('protectores')?.id).toBe(caja.activa().id);
    expect(s.poner('no-existe').ok).toBe(false);
  });
  it('usa la caja vacía si la hay y respeta el tope', () => {
    const { s, caja } = abrir();
    s.poner('niacinamida');
    expect(caja.cajas().length).toBe(1);
    for (let i = 1; i < MAX_CAJAS; i++) s.poner('niacinamida');
    const lleno = JSON.stringify(caja.cajas());
    expect(s.poner('niacinamida')).toMatchObject({ ok: false, motivo: 'tope' });
    expect(JSON.stringify(caja.cajas())).toBe(lleno);
  });
});
