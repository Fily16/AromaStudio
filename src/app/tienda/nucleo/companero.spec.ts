import { TestBed } from '@angular/core/testing';
import { CompaneroComponent } from '../paginas/carrito/companero.component';
import { MediosPagoComponent } from '../ui';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { CompaneroService } from './companero.service';
import { EnvioService, PROVINCIA } from './envio.service';
import { montar, precioFijo } from './pruebas.ayuda';

const FOAM = 'skin1004-poremizing-deep-cleansing-foam', RELIEF = 'beautyofjoseon-relief-sun', CREMA345 = 'dralthea-345-relief-cream', RETINAL = 'celimax-retinal-shot-booster';

describe('bolsa con una sola unidad: un compañero, una vez', () => {
  afterEach(() => TestBed.resetTestingModule());
  const abrir = (slug: string, destino = '') => {
    montar();
    const b = TestBed.inject(BolsaBellezaService), e = TestBed.inject(EnvioService), f = TestBed.createComponent(CompaneroComponent);
    b.fijar(slug, 1); e.elegir(destino); f.detectChanges();
    const el: HTMLElement = f.nativeElement, limpio = (x?: string | null) => (x ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
    return { b, e, f, el, oferta: () => { f.detectChanges(); return TestBed.inject(CompaneroService).oferta(); }, h: () => { f.detectChanges(); return limpio(el.querySelector('.uno p')?.textContent); }, todo: () => { f.detectChanges(); return limpio(el.textContent); } };
  };
  it('Lima: el de su rutina con el que el envío sale gratis, y cuánto se ahorra', () => {
    const p = abrir(FOAM, 'Miraflores');
    expect([p.h(), p.el.querySelectorAll('n-comprar').length]).toEqual(['Protector solar en barra, S/ 66Con esto, tu envío de S/ 15 sale gratis.', 1]);
    // Es verdad: al agregarlo, el envío queda gratis.
    p.b.agregar(p.oferta()!.v.belleza!.slug, 1); expect(p.b.total()).toBeGreaterThanOrEqual(149); expect(p.todo()).toBe('');
  });
  it('sin el monto exacto no se dice cuánto; a provincia, que el envío no sube; sin destino, solo que van juntos', () => {
    const p = abrir(FOAM, 'Miraflores'); precioFijo(false); expect(p.h()).toBe('Protector solar en barra, S/ 66Con esto, tu envío sale gratis.'); precioFijo(true);
    p.e.elegir(PROVINCIA); expect(p.h()).toBe('Protector solar en barra, S/ 66El envío sigue en S/ 20.');
    p.e.elegir(''); expect(p.h()).toBe('Protector solar en barra, S/ 66Se usan juntos.');
  });
  it('no recomienda retinal, y a quien lleva retinal solo le ofrece protector solar', () => {
    expect(abrir(CREMA345, PROVINCIA).oferta()!.v.belleza!.slug).toBe(RELIEF); TestBed.resetTestingModule();
    for (const d of ['Miraflores', PROVINCIA]) { expect(abrir(RETINAL, d).oferta()!.v.belleza!.paso).toBe('proteger'); TestBed.resetTestingModule(); }
  });
  it('un solo renglón, sin foto ni otro botón; con dos unidades no sale', () => {
    const p = abrir(FOAM, 'Miraflores');
    expect([p.el.querySelectorAll('img').length, p.el.querySelectorAll('h3, button.n-enlace').length]).toEqual([0, 0]); TestBed.resetTestingModule();
    const q = abrir(FOAM, 'Miraflores'); q.b.fijar(FOAM, 2); expect(q.oferta()).toBeNull();
  });
  it('bajo «Continuar», cuándo y con qué se paga, en una frase', () => {
    montar(); const e = TestBed.inject(EnvioService), f = TestBed.createComponent(MediosPagoComponent);
    const dice = (d: string, pago = 'stock') => { e.elegir(d); f.componentRef.setInput('pago', pago); f.detectChanges(); return f.nativeElement.textContent; };
    expect(dice('Lince')).toBe('Pagas al recibir con Yape, Plin o transferencia; o antes, con tarjeta.');
    expect([dice(PROVINCIA), dice('Ancón'), dice(PROVINCIA, 'mixto')]).toEqual(Array(3).fill('Pagas antes del envío con Yape, Plin, transferencia o tarjeta.'));
    expect(dice('')).toBe('En Lima pagas al recibir; a provincia, antes del envío.');
    expect(dice('Lince', 'encargo')).toContain('adelanto'); expect(dice('Lince', 'mixto')).toContain('La belleza y su envío, al recibir.');
  });
});
