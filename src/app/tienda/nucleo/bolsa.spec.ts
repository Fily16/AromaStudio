import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CartService } from '../../services/cart.service';
import { BolsaService } from './bolsa.service';
import { CatalogoService } from './catalogo.service';
import { montar, pack, perfume, Montaje, enConsulta } from './pruebas.ayuda';

const TOCOBO = 'tocobo-cica-cooling-sun-stick'; // 64 / 59 / 54
const MADECA = 'centellian24-madeca-cream-time-reverse';

afterEach(() => TestBed.resetTestingModule());

describe('BolsaService', () => {
  const abrir = (m: Montaje) => { montar(m); return { b: TestBed.inject(BolsaService), cat: TestBed.inject(CatalogoService), cart: TestBed.inject(CartService) }; };

  it('muestra juntos dos pedidos distintos', () => {
    const { b, cat, cart } = abrir({ productos: of([perfume(1)]), stock: { 1: 2 } });
    expect([b.vacia(), b.pedidos().length]).toEqual([true, 0]);
    b.agregar(cat.bellezaPorSlug(TOCOBO)!, 6);
    b.agregar(cat.perfumePorId(1)!);
    expect(b.pedidos().map((p) => [p.tipo, p.unidades, p.total, p.listo])).toEqual([['belleza', 6, 354, true], ['perfumes', 1, 105, true]]);
    expect([b.sonDos(), b.unidades()]).toEqual([true, 7]);
    // La belleza no se mezcla con los perfumes del carrito.
    expect(cart.getOrderItems()).toEqual([{ productId: 1, quantity: 1, unitPricePen: 105 }]);
  });
  it('un solo cierre, siempre con datos; los perfumes que no se pueden pedir se quedan y la belleza sale', () => {
    const { b, cat } = abrir({ productos: of([perfume(1), perfume(2)]), stock: { 1: 2 } });
    expect(b.cierre()).toBeNull();
    b.agregar(cat.bellezaPorSlug(TOCOBO)!, 6);
    expect(b.cierre()).toMatchObject({ via: 'datos', boton: 'Continuar', unidades: 6, total: 354, listo: true, falta: '', soloBelleza: false });
    b.agregar(cat.perfumePorId(2)!, 1, 'CONSOLIDADO');
    expect(b.cierre()).toMatchObject({ via: 'datos', unidades: 6, total: 354, listo: true, soloBelleza: true, falta: 'Te faltan 2 unidades para el mínimo por encargo.' });
    b.cambiar(cat.perfumePorId(2)!, 2);
    expect(b.cierre()).toMatchObject({ unidades: 9, total: 354 + 270, listo: true, falta: '', soloBelleza: false });
    b.belleza.vaciar(); b.cambiar(cat.perfumePorId(2)!, -1);
    expect(b.cierre()).toMatchObject({ listo: false, soloBelleza: false, falta: 'Te falta 1 unidad para el mínimo por encargo.' });
  });
  it('respeta el tope de stock sumando lo que ya está', () => {
    const { b, cat } = abrir({ productos: of([perfume(1)]), stock: { 1: 2 } });
    const v = cat.perfumePorId(1)!;
    expect([b.agregar(v, 3).motivo, b.agregar(v, 2).ok, b.agregar(v).motivo, b.cantidadDe(v)]).toEqual(['sin-stock', true, 'sin-stock', 2]);
  });
  it('encargo: mínimo 3 y no se mezcla con stock ni packs', () => {
    const { b, cat, cart } = abrir({ productos: of([perfume(1), perfume(2)]), stock: { 1: 5 } });
    expect(b.agregar(cat.perfumePorId(2)!, 2).ok).toBe(true);
    expect(b.pedidos()[0]).toMatchObject({ listo: false, falta: 'Te falta 1 unidad para el mínimo por encargo.' });
    expect(b.agregar(cat.perfumePorId(1)!).motivo).toBe('otro-canal');
    expect(b.agregar(cat.perfumePorId(1)!, 1, 'CONSOLIDADO').ok).toBe(true);
    expect(b.pedidos()[0].listo).toBe(true);
    expect(b.agregarPromo(pack(9, [1])).motivo).toBe('otro-canal');
    cart.clear();
    expect(b.agregarPromo(pack(9, [1], 1)).ok).toBe(true);
    expect(b.agregarPromo(pack(9, [1], 1)).motivo).toBe('sin-stock');
    expect(b.agregar(cat.perfumePorId(2)!).motivo).toBe('otro-canal');
    expect(b.agregar(cat.perfumePorId(1)!).ok).toBe(true);
    expect(b.agregarPromo({ ...pack(8, [1]), active: false }).motivo).toBe('sin-stock');
  });
  it('encargo cerrado: no agrega, y lo que ya estaba queda bloqueado', () => {
    montar({ productos: of([perfume(2)]) }).abierto.set(true);
    const b = TestBed.inject(BolsaService), cat = TestBed.inject(CatalogoService);
    b.agregar(cat.perfumePorId(2)!, 3);
    TestBed.resetTestingModule();
    const r = abrir({ productos: of([perfume(2)]), abierto: false });
    expect(r.b.agregar(r.cat.perfumePorId(2)!).motivo).toBe('encargo-cerrado');
    r.cart.addItem(perfume(2), 3, 'CONSOLIDADO', 90);
    expect(r.b.pedidos()[0]).toMatchObject({ listo: false, falta: 'El encargo está cerrado. Espera la próxima apertura.' });
  });
  it('1 unidad de belleza ya se puede pedir; lo que se consulta no se agrega', () => {
    const { b, cat } = abrir({}); enConsulta(MADECA);
    expect(b.agregar(cat.bellezaPorSlug(TOCOBO)!)).toEqual({ ok: true, mensaje: 'Agregaste Cica Cooling Sun Stick.' });
    expect(b.pedidos()).toMatchObject([{ tipo: 'belleza', unidades: 1, total: 64, listo: true, falta: '' }]);
    const m = cat.bellezaPorSlug(MADECA)!;
    expect(m).toMatchObject({ estado: 'consultar', comprable: false, precio: { valor: null, texto: 'Consultar precio', nota: '', lineas: [] }, accion: { tipo: 'consultar', habilitada: true } });
    expect(b.agregar(m)).toMatchObject({ ok: false, motivo: 'consultar' });
    expect(b.unidades()).toBe(1);
    expect(decodeURIComponent(b.enlaceConsulta(m))).toContain('¿Qué precio tiene Centellian24 Madeca Cream Time Reverse');
    expect(decodeURIComponent(b.enlaceConsulta(cat.bellezaPorSlug(TOCOBO)!))).toContain('Tengo una consulta sobre Tocobo Cica Cooling Sun Stick (18 g).');
  });
  it('«− 1 +» en belleza y en perfumes; los perfumes no bajan el precio de la belleza', () => {
    const { b, cat, cart } = abrir({ productos: of([perfume(1)]), stock: { 1: 2 } });
    const v = cat.bellezaPorSlug(TOCOBO)!, p = cat.perfumePorId(1)!;
    b.fijar(v, 5); b.agregar(p, 2);
    expect([b.belleza.tramo(), b.belleza.total(), b.unidades()]).toEqual([1, 320, 7]);
    expect(b.cambiar(v, 1).ok).toBe(true);
    expect([b.cantidadDe(v), b.belleza.total()]).toEqual([6, 354]);
    expect([b.cambiar(p, 1).motivo, b.cambiar(p, -1).ok, b.cantidadDe(p)]).toEqual(['sin-stock', true, 1]);
    b.cambiar(p, -1); b.quitar(v);
    expect([b.vacia(), cart.getOrderItems()]).toEqual([true, []]);
  });
  it('«tu pedido sigue aquí» solo si ya había algo al abrir', () => {
    const { b, cat } = abrir({});
    b.agregar(cat.bellezaPorSlug(TOCOBO)!);
    expect(b.sigueAqui()).toBe(false);
    const guardado = localStorage.getItem('nurevia_bolsa_v1')!;
    TestBed.resetTestingModule(); montar(); localStorage.setItem('nurevia_bolsa_v1', guardado);
    const otra = TestBed.inject(BolsaService);
    expect(otra.sigueAqui()).toBe(true);
    otra.belleza.vaciar();
    expect(otra.sigueAqui()).toBe(false);
  });
});
