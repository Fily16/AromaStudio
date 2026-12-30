import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CatalogoService } from '../nucleo/catalogo.service';
import { PerfumesService } from '../nucleo/perfumes.service';
import { montar, perfume } from '../nucleo/pruebas.ayuda';
import { TarjetaProductoComponent, notasEnTarjeta, paraQuienEnTarjeta } from './tarjeta-producto.component';

const NOTAS = { notesTop: 'mango,coconut,passionfruit', notesMiddle: 'rose', notesBase: 'vanilla,musk' };
const limpio = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('tarjeta de producto', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('perfume: dos notas, en el orden de su ficha; sin repetir y sin inventar', () => {
    const de = (x: object) => notasEnTarjeta(perfume(1, x));
    expect([de(NOTAS), de({ notesTop: 'sugar', notesMiddle: 'rose', notesBase: 'vanilla' }), de({ notesTop: 'vanilla', notesBase: 'vanilla,musk' }), de({ notesTop: 'vanilla' }), de({})])
      .toEqual(['mango y coco', 'azúcar y vainilla', 'vainilla y almizcle', 'vainilla', '']);
  });
  it('perfume: «Unisex» solo si lo dice el proveedor, porque el servidor lo pone cuando no sabe', () => {
    const de = (category: string | null, type: string | null) => paraQuienEnTarjeta({ category, type } as never);
    expect([de('women', null), de('men', 'Men EDP'), de('unisex', 'Unisex EDP'), de('unisex', null), de('unisex', 'EDP'), de('unisex', 'Women EDP'), de(null, null)])
      .toEqual(['Para ella', 'Para él', 'Unisex', '', '', '', '']);
  });
  it('lo pinta con lo que ya trae la lista, sin pedir nada por tarjeta; sin datos, no pinta nada', () => {
    const getProducts = vi.fn(() => of([perfume(1, NOTAS), perfume(2, { category: 'unisex' })]));
    montar({ stock: { 1: 5, 2: 5 }, api: { getProducts } }); TestBed.inject(PerfumesService).cargar();
    const c = TestBed.inject(CatalogoService), ver = (id: number) => {
      const f = TestBed.createComponent(TarjetaProductoComponent); f.componentRef.setInput('producto', c.perfumePorId(id)); f.detectChanges();
      return [limpio(f.nativeElement.querySelector('.sirve')), limpio(f.nativeElement.querySelector('.nombre'))];
    };
    expect([ver(1), ver(2)]).toEqual([['Huele a mango y coco', 'Lattafa · 100 ml · Para ella'], ['', 'Lattafa · 100 ml']]);
    expect(getProducts).toHaveBeenCalledTimes(1);
  });
  it('belleza: el nombre del envase y el tamaño, una sola vez', () => {
    montar(); const f = TestBed.createComponent(TarjetaProductoComponent); f.componentRef.setInput('producto', TestBed.inject(CatalogoService).bellezaPorSlug('tocobo-cotton-soft-sun-stick')); f.detectChanges();
    expect(limpio(f.nativeElement.querySelector('.nombre'))).toBe('Tocobo Cotton Soft Sun Stick · 19 g');
  });
});
