import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { CartService } from '../../services/cart.service';
import { BolsaService } from './bolsa.service';
import { CajaService, MAX_CAJAS } from './caja.service';
import { CatalogoService } from './catalogo.service';
import { montar, pack, perfume, Montaje } from './pruebas.ayuda';

const TOCOBO = 'tocobo-cica-cooling-sun-stick'; // 59 / 54
const ANUA = 'anua-niacinamide-txa-serum'; // 108 / 100
const nuevaCaja = (m: Montaje = {}) => { montar(m); return TestBed.inject(CajaService); };

beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); TestBed.resetTestingModule(); });

describe('CajaService', () => {
  it('5 → 6: se completa y recién ahí se puede pedir', () => {
    const c = nuevaCaja();
    expect(c.pendiente()).toBe('Agrega productos a tu caja.');
    c.agregar(TOCOBO, 5);
    expect([c.llenos(), c.faltan(), c.completa(), c.puedePedir()]).toEqual([5, 1, false, false]);
    expect(c.pendiente()).toBe('Te falta 1 producto.');
    expect(c.pedirPorWhatsApp().ok).toBe(false);
    expect(c.agregar(ANUA)).toEqual({ ok: true, mensaje: 'Tu caja está completa.' });
    expect([c.completa(), c.puedePedir(), c.total(), c.pendiente()]).toEqual([true, true, 59 * 5 + 108, '']);
    expect(c.activa().lineas.map((l) => [l.cantidad, l.precioUnidad, l.subtotal])).toEqual([[5, 59, 295], [1, 108, 108]]);
    expect(c.activa().precioPromedio).toBe(67.17);
  });
  it('la séptima no entra en una caja de 6 y no se pierde nada', () => {
    const c = nuevaCaja();
    c.agregar(TOCOBO, 6);
    expect(c.agregar(ANUA)).toMatchObject({ ok: false, motivo: 'caja-llena' });
    c.vaciar();
    c.agregar(TOCOBO, 4);
    expect(c.agregar(ANUA, 3)).toMatchObject({ ok: false, motivo: 'no-cabe', mensaje: 'Solo quedan 2 espacios en tu caja.' });
    expect(c.llenos()).toBe(4);
  });
  it('12 incompleta: se cuenta el precio de 6 y se dice cuánto baja; con las 12, el de 12', () => {
    const c = nuevaCaja();
    c.agregar(TOCOBO, 6);
    expect([c.total(), c.ahorro(), c.activa().ahorroPosible]).toEqual([354, 0, 30]);
    expect(c.frase()).toBe('En una caja de 12 completa, lo que llevas baja S/ 30.');
    c.cambiarTamano(12);
    // Nunca un número menor al que se pagaría hoy.
    expect([c.total(), c.faltan(), c.puedePedir(), c.ahorro()]).toEqual([354, 6, false, 0]);
    expect(c.activa()).toMatchObject({ tarifa: 6, precioPromedio: 59, promedioCon12: 54, ahorroPosible: 30 });
    expect([c.frase(), c.frasePrecio(c.activa(), true)]).toEqual(['Completa las 12 y lo que llevas baja S/ 30.', 'Con las 12, baja S/ 30']);
    expect(c.mensajeWhatsApp()).toContain('*Caja de 12* (6 de 12, me faltan 6; precio de caja de 6 hasta completarla)');
    expect(c.mensajeWhatsApp()).toContain('6 x Tocobo Cica Cooling Sun Stick (18 g): S/ 59 c/u = S/ 354');
    c.agregar(TOCOBO, 5);
    expect([c.faltan(), c.total(), c.activa().ahorroPosible]).toEqual([1, 649, 55]);
    c.agregar(TOCOBO);
    // Igual que la lista aprobada: S/ 648 y S/ 60 de ahorro.
    expect([c.total(), c.ahorro(), c.completa()]).toEqual([648, 60, true]);
    expect(c.activa()).toMatchObject({ tarifa: 12, precioPromedio: 54, promedioCon12: null, ahorroPosible: 0 });
    expect(c.frase()).toBe('Ahorras S/ 60 frente a la caja de 6.');
    expect(c.mensajeWhatsApp()).toContain('S/ 54 c/u = S/ 648');
    c.quitar(TOCOBO);
    expect([c.total(), c.ahorro()]).toEqual([649, 0]);
    c.vaciar();
    expect([c.total(), c.frase()]).toEqual([0, '']);
  });
  it('12 → 6 solo si entra', () => {
    const c = nuevaCaja();
    c.cambiarTamano(12);
    c.agregar(TOCOBO, 7);
    expect(c.cambiarTamano(6)).toMatchObject({ ok: false, mensaje: 'Para pasar a caja de 6, quita 1 producto.' });
    expect(c.tamano()).toBe(12);
    c.quitar(TOCOBO);
    expect(c.cambiarTamano(6).ok).toBe(true);
    expect([c.tamano(), c.completa(), c.total()]).toEqual([6, true, 354]);
  });
  it('agrega en un espacio elegido, mueve, intercambia y quita', () => {
    const c = nuevaCaja();
    c.agregar(TOCOBO, 1, 3);
    c.agregar(ANUA);
    const s = () => c.espacios().map((p) => p?.slug.split('-')[0] ?? '');
    expect(s()).toEqual(['anua', '', '', 'tocobo', '', '']);
    c.mover(3, 0);
    expect(s()).toEqual(['tocobo', '', '', 'anua', '', '']);
    c.mover(0, 5); c.mover(1, 2); c.mover(5, 9);
    expect(s()).toEqual(['', '', '', 'anua', '', 'tocobo']);
    c.quitarEspacio(3); c.quitarEspacio(0); c.quitar('nada');
    expect(c.llenos()).toBe(1);
  });
  it('varias cajas: cada una con su precio, y todas completas para pedir', () => {
    const c = nuevaCaja();
    c.agregar(TOCOBO, 6);
    c.nuevaCaja(12);
    expect([c.cajas().length, c.tamano(), c.llenos()]).toEqual([2, 12, 0]);
    expect(c.puedePedir()).toBe(true); // la segunda está vacía: no cuenta
    c.agregar(TOCOBO, 11);
    expect([c.puedePedir(), c.pendiente()]).toEqual([false, 'Te falta 1 producto en la Caja 2.']);
    c.agregar(TOCOBO);
    expect([c.puedePedir(), c.unidades(), c.totalPedido(), c.ahorroPedido()]).toEqual([true, 18, 354 + 648, 60]);
    expect(c.cantidadDe(TOCOBO)).toBe(18);
    c.eliminar(c.cajas()[0].id);
    expect(c.cajas().map((x) => [x.nombre, x.tamano])).toEqual([['Caja 1', 12]]);
    c.eliminar(c.cajas()[0].id);
    expect([c.cajas().length, c.unidades()]).toEqual([1, 0]);
  });
  it('no abre otra si ya hay una vacía y respeta el tope', () => {
    const c = nuevaCaja();
    c.nuevaCaja(12);
    expect(c.cajas().length).toBe(1);
    for (let i = 0; i < MAX_CAJAS; i++) { c.agregar(TOCOBO); c.nuevaCaja(6); }
    expect(c.cajas().length).toBe(MAX_CAJAS);
    expect(c.nuevaCaja(6)).toMatchObject({ ok: false, motivo: 'tope' });
  });
  it('propone unir dos cajas de 6 completas', () => {
    const c = nuevaCaja();
    c.agregar(TOCOBO, 6);
    expect(c.sugerenciaUnir()).toBeNull();
    c.nuevaCaja(6);
    c.agregar(ANUA, 6);
    const s = c.sugerenciaUnir()!;
    expect(s.ahorro).toBe(30 + 48);
    const antes = c.totalPedido();
    c.unir(...s.ids);
    expect([c.cajas().length, c.tamano(), c.completa(), antes - c.totalPedido()]).toEqual([1, 12, true, 78]);
  });
  it('se guarda en el navegador y aguanta datos dañados', () => {
    let c = nuevaCaja();
    c.agregar(TOCOBO, 2);
    const guardado = localStorage.getItem('nurevia_cajas_v1')!;
    const abrir = (texto: string) => { TestBed.resetTestingModule(); montar(); localStorage.setItem('nurevia_cajas_v1', texto); return TestBed.inject(CajaService); };
    c = abrir(guardado);
    expect(c.llenos()).toBe(2);
    for (const malo of ['{', '[]', '{"cajas":[{"id":1,"tamano":7}]}', '{"cajas":"x"}', 'null']) {
      c = abrir(malo);
      expect([c.cajas().length, c.tamano(), c.llenos()]).toEqual([1, 6, 0]);
    }
    c = abrir(`{"cajas":[{"id":"z","tamano":6,"espacios":["${TOCOBO}","retirado",5]}],"activa":"otra"}`);
    TestBed.inject(ApplicationRef).tick();
    expect([c.llenos(), c.espacios().length, c.avisoRetirados()]).toEqual([1, 6, 'Quitamos 1 producto que ya no está disponible en tu caja.']);
  });
  it('dos cajas guardadas con el mismo id: se separan y ninguna se pierde', () => {
    montar();
    const e = (n: number) => Array.from({ length: 6 }, (_, i) => (i < n ? TOCOBO : null));
    localStorage.setItem('nurevia_cajas_v1', JSON.stringify({ cajas: [{ id: 'a', tamano: 6, espacios: e(2) }, { id: 'a', tamano: 6, espacios: e(5) }], activa: 'a' }));
    const c = TestBed.inject(CajaService);
    expect(c.cajas().map((x) => x.llenos)).toEqual([2, 5]);
    expect(new Set(c.cajas().map((x) => x.id)).size).toBe(2);
    c.eliminar(c.cajas()[1].id);
    expect(c.cajas().map((x) => x.llenos)).toEqual([2]);
  });
  it('funciona con el backend caído', () => {
    for (const productos of [NEVER, throwError(() => new Error('x'))]) {
      TestBed.resetTestingModule();
      const c = nuevaCaja({ productos });
      c.agregar(TOCOBO, 6);
      expect(c.puedePedir()).toBe(true);
    }
  });
  it('agregarVarios informa si no entra todo', () => {
    const c = nuevaCaja();
    c.agregar(TOCOBO, 5);
    expect(c.agregarVarios([ANUA, TOCOBO])).toMatchObject({ ok: false, mensaje: 'Agregamos 1 de 2: no hay más espacio en esta caja.' });
    expect(c.agregar('inventado')).toMatchObject({ ok: false, motivo: 'no-disponible' });
  });
  it('mensaje de WhatsApp completo', () => {
    const c = nuevaCaja();
    c.agregar(TOCOBO, 5); c.agregar(ANUA);
    expect(c.mensajeWhatsApp({ nombre: ' Ana *X*\n', ciudad: 'Arequipa' })).toBe([
      'Hola, Nurevia. Soy Ana X, de Arequipa. Quiero pedir esta caja:', '',
      '*Caja de 6*',
      '- 5 x Tocobo Cica Cooling Sun Stick (18 g): S/ 59 c/u = S/ 295',
      '- 1 x Anua Niacinamide 10% + TXA 4% (30 ml): S/ 108 c/u = S/ 108', '',
      '*Total: S/ 403* (6 unidades)', '',
      '¿Me confirman disponibilidad, pago y entrega?',
    ].join('\n'));
    c.nuevaCaja(6); c.agregar(ANUA);
    const m = c.mensajeWhatsApp();
    expect(m).toContain('Hola, Nurevia. Quiero pedir estas 2 cajas:');
    expect(m).toContain('*Caja 2: Caja de 6* (1 de 6, me faltan 5)');
    expect(m).toContain('*Total: S/ 511* (7 unidades)');
  });
  it('pedir abre WhatsApp, avisa a los píxeles y NO vacía la caja ni cuenta como compra', () => {
    const c = nuevaCaja();
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    const track = vi.fn(); (window as any).ttq = { track };
    c.agregar(TOCOBO, 6);
    expect(c.pedirPorWhatsApp({ nombre: 'Ana' }).ok).toBe(true);
    vi.runAllTimers();
    expect(decodeURIComponent(String(abrir.mock.calls[0][0]))).toContain('S/ 354');
    expect(track.mock.calls.map((x) => x[0])).toEqual(['AddToCart', 'InitiateCheckout', 'Contact']);
    expect(track.mock.calls[1][1]).toMatchObject({ value: 354, currency: 'PEN', quantity: 6 });
    expect(c.unidades()).toBe(6);
    delete (window as any).ttq;
  });
});

describe('BolsaService', () => {
  const abrir = (m: Montaje) => { montar(m); return { b: TestBed.inject(BolsaService), cat: TestBed.inject(CatalogoService), cart: TestBed.inject(CartService), caja: TestBed.inject(CajaService) }; };

  it('muestra juntos dos pedidos distintos', () => {
    const { b, cat, cart } = abrir({ productos: of([perfume(1)]), stock: { 1: 2 } });
    expect([b.vacia(), b.pedidos().length]).toEqual([true, 0]);
    b.agregar(cat.bellezaPorSlug(TOCOBO)!, 6);
    b.agregar(cat.perfumePorId(1)!);
    expect(b.pedidos().map((p) => [p.tipo, p.via, p.unidades, p.total, p.listo])).toEqual([['cajas', 'whatsapp', 6, 354, true], ['perfumes', 'tienda', 1, 105, true]]);
    expect([b.sonDos(), b.unidades()]).toEqual([true, 7]);
    // La belleza jamás entra a lo que va a POST /orders.
    expect(cart.getOrderItems()).toEqual([{ productId: 1, quantity: 1, unitPricePen: 105 }]);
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
});
