import { Component, provideZonelessChangeDetection } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { Order } from '../../../models/api.models';
import { environment } from '../../../../environments/environment';
import { montar } from '../../nucleo/pruebas.ayuda';
import { OpinionesComponent } from '../../ui';
import { OpinarComponent } from './opinar.component';

const pedido = (extra: Partial<Order> = {}) => ({
  orderCode: 'AS-0012', paymentStatus: 'PAGADO', beautyItems: [{ id: 1, slug: 'tocobo-x', productName: 'Tocobo X (19 g)' }],
  items: [{ product: { id: 7, brand: 'Lattafa', name: 'Asad' }, quantity: 1 }], ...extra,
}) as unknown as Order;

describe('opinar: solo quien compró', () => {
  afterEach(() => TestBed.resetTestingModule());
  const abrir = (r: Observable<Order>) => {
    const { http } = montar({ api: { getOrderByCode: () => r }, providers: [provideZonelessChangeDetection(), { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ codigo: 'as-0012' }) } } }] });
    const f = TestBed.createComponent(OpinarComponent); f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    const poner = (n: string, v: string) => { const i = el.querySelector<HTMLInputElement>(`[name=${n}]`)!; i.value = v; i.dispatchEvent(new Event('input')); };
    const manda = () => { el.querySelector('form')!.dispatchEvent(new Event('submit')); f.detectChanges(); };
    const marca = (n: string, i: number) => { el.querySelectorAll<HTMLInputElement>(`[name=${n}]`)[i].dispatchEvent(new Event('change')); f.detectChanges(); };
    const h1 = () => el.querySelector('h1')!.textContent;
    return { http, f, el, poner, manda, marca, h1, entrar: () => { poner('phone', '987 654 321'); manda(); } };
  };
  it('trae el código del enlace, pide el celular y ofrece lo comprado y la tienda, sin nada marcado', () => {
    const p = abrir(of(pedido()));
    expect(p.el.querySelector<HTMLInputElement>('[name=orderCode]')!.value).toBe('AS-0012');
    p.manda(); expect(p.el.textContent).toContain('Escribe el celular con el que compraste.');
    p.entrar();
    expect([...p.el.querySelectorAll('.opcion')].map((x) => x.textContent!.trim())).toEqual(['Tocobo X (19 g)', 'Lattafa Asad', 'La tienda y la atención']);
    expect(p.el.querySelectorAll('input:checked').length).toBe(0);
  });
  it('sin entregar no deja opinar, y un pedido ajeno no dice qué falló', () => {
    const dice = (x: Partial<Order>) => { const a = abrir(of(pedido(x))); a.entrar(); const h = a.h1(); TestBed.resetTestingModule(); return h; };
    // «Verificado» en un pedido de tienda o que se paga al recibir es solo que se aceptó.
    expect([dice({ paymentStatus: 'SEPARADO' }), dice({ paymentStatus: 'VERIFICADO', channel: 'STOCK' }), dice({ paymentStatus: 'VERIFICADO', channel: 'CONSOLIDADO', payOnDelivery: true })]).toEqual(['Todavía no', 'Todavía no', 'Todavía no']);
    expect([dice({ paymentStatus: 'VERIFICADO', channel: 'CONSOLIDADO' }), dice({ channel: 'STOCK' })]).toEqual(['¿Cómo te fue?', '¿Cómo te fue?']);
    const b = abrir(throwError(() => new HttpErrorResponse({ status: 404 }))); b.entrar(); expect(b.el.textContent).toContain('No encontramos un pedido con esos datos.');
  });
  it('manda lo que pide el servidor, agradece y ofrece lo que falta; si ya opinó, deja de ofrecerlo', () => {
    const p = abrir(of(pedido())); p.entrar();
    p.manda(); expect(p.el.textContent).toContain('Elige de qué quieres opinar.');
    p.marca('productSlug', 0); p.manda(); expect(p.el.textContent).toContain('Elige de 1 a 5 estrellas.');
    p.marca('rating', 1); p.poner('text', '  Llegó   tarde, pero bien. '); p.manda();
    const r = p.http.expectOne(`${environment.apiUrl}/reviews`);
    expect(r.request.body).toEqual({ orderCode: 'AS-0012', phone: '987654321', rating: 2, text: 'Llegó tarde, pero bien.', productSlug: 'tocobo-x' });
    r.flush({ status: 'PENDIENTE' }); p.f.detectChanges();
    expect([p.h1(), p.el.textContent!.includes('sea buena o mala')]).toEqual(['Gracias por tu opinión', true]);
    const otras = p.el.querySelectorAll<HTMLButtonElement>('.otras button'); expect([...otras].map((x) => x.textContent)).toEqual(['Lattafa Asad', 'La tienda y la atención']);
    otras[0].click(); p.f.detectChanges(); p.marca('rating', 4); p.poner('text', 'Huele muy bien y dura.'); p.manda();
    const s = p.http.expectOne(`${environment.apiUrl}/reviews`); expect(s.request.body.productId).toBe(7);
    s.flush({ message: 'Ya recibimos tu opinión sobre esta compra. Gracias.', code: 'YA_OPINO' }, { status: 409, statusText: 'x' }); p.f.detectChanges();
    expect([p.el.textContent!.includes('Ya recibimos tu opinión'), p.el.querySelectorAll('.opcion').length]).toEqual([true, 1]);
  });
});

@Component({ imports: [OpinionesComponent], template: `<n-opiniones slug="x" nombre="Marca X" /><n-opiniones tienda corto />` })
class Muestra {}
describe('bloque de opiniones', () => {
  afterEach(() => TestBed.resetTestingModule());
  const opinion = (id: number, rating: number) => ({ id, name: 'Ana P.', place: 'Lima', month: '2026-12', bought: 'X', rating, text: `Texto ${id}`, reply: null, productSlug: 'x', productId: null });
  const ver = (ficha: unknown, tienda: unknown = null) => {
    const { http } = montar({ providers: [provideZonelessChangeDetection()] });
    const f = TestBed.createComponent(Muestra); f.detectChanges(); TestBed.tick();
    http.expectOne(`${environment.apiUrl}/reviews?slug=x`).flush(ficha as object, ficha ? undefined : { status: 500, statusText: 'x' });
    http.expectOne(`${environment.apiUrl}/reviews/store`).flush((tienda ?? { average: null, count: 0, stars: {}, reviews: [] }) as object); f.detectChanges();
    return { f, el: f.nativeElement as HTMLElement, datos: () => document.head.querySelectorAll('script[type="application/ld+json"]').length };
  };
  it('con cero opiniones o si falla no pinta nada, ni estrellas ni datos para buscadores', () => {
    const a = ver(null); expect([a.el.textContent, a.el.querySelectorAll('n-estrellas').length, a.datos()]).toEqual(['', 0, 0]);
  });
  it('con opiniones: la nota (3,6), cuántas son (5), en el orden del servidor y sin esconder las malas', () => {
    const l = [opinion(5, 1), opinion(4, 5), opinion(3, 2), opinion(2, 5), opinion(1, 5)], d = { average: 3.6, count: 5, stars: { 5: 3, 4: 0, 3: 0, 2: 1, 1: 1 }, reviews: l };
    const { el, f, datos } = ver(d, d), [ficha, corto] = [...el.querySelectorAll('n-opiniones')];
    expect(ficha.querySelector('.nota')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('3,65 opiniones');
    const dice = (e: Element) => [...e.querySelectorAll('.dice')].map((x) => x.textContent);
    expect([dice(ficha), dice(corto)]).toEqual([['Texto 5', 'Texto 4', 'Texto 3'], ['Texto 5', 'Texto 4', 'Texto 3']]);
    ficha.querySelector('button')!.click(); f.detectChanges(); expect(dice(ficha).length).toBe(5);
    expect([datos(), corto.querySelector('a.n-enlace')!.textContent, ficha.textContent!.includes('diciembre de 2026')]).toEqual([1, 'Ver las 5 opiniones', true]);
    f.destroy(); expect(datos()).toBe(0);
  });
});
