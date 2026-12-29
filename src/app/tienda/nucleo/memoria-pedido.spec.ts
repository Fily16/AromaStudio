import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Product } from '../../models/api.models';
import { CartService } from '../../services/cart.service';
import { BolsaService } from './bolsa.service';
import { CLAVE_PEDIDO } from './memoria-pedido.service';
import { PedidoStore } from './pedido.store';
import { PerfumesService } from './perfumes.service';
import { Montaje, montar, pack, perfume } from './pruebas.ayuda';

const guardado = () => JSON.parse(localStorage.getItem(CLAVE_PEDIDO) ?? 'null');
const asentar = async () => { TestBed.tick(); await Promise.resolve(); TestBed.tick(); TestBed.tick(); };

/** Abre la tienda (como al recargar) con lo que hubiera en el navegador. */
async function abrir(m: Montaje, memoria?: unknown) {
  TestBed.resetTestingModule();
  montar(m);
  if (memoria !== undefined) localStorage.setItem(CLAVE_PEDIDO, typeof memoria === 'string' ? memoria : JSON.stringify(memoria));
  const bolsa = TestBed.inject(BolsaService);
  await asentar();
  return { bolsa, cart: TestBed.inject(CartService) };
}
async function avisoEnCarrito() {
  const s = TestBed.runInInjectionContext(() => new PedidoStore());
  await asentar();
  return s.avisoRetirados();
}
const lista = (...p: Product[]) => of(p);

describe('El pedido de perfumes sobrevive a la recarga', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('guarda solo ids, cantidades y canal, y se borra al vaciar', async () => {
    const { cart } = await abrir({ productos: lista(perfume(1)), stock: { 1: 5 } });
    expect(localStorage.getItem(CLAVE_PEDIDO)).toBeNull();
    cart.addItem(perfume(1), 2, 'STOCK', 105); cart.addPromo(pack(7, [1]), 1);
    await asentar();
    expect(guardado()).toEqual({ canal: 'STOCK', perfumes: [[1, 2]], packs: [[7, 1]] });
    cart.clear();
    await asentar();
    expect(guardado()).toBeNull();
  });
  it('vuelve con el precio de HOY y manda lo mismo de siempre al backend', async () => {
    const { bolsa, cart } = await abrir(
      { productos: lista(perfume(1, { stockPricePen: 130 })), stock: { 1: 5 }, promos: [{ ...pack(7, [1]), pricePen: 250 }] },
      { canal: 'STOCK', perfumes: [[1, 2]], packs: [[7, 1]] });
    expect([cart.totalPen(), cart.catalogType(), bolsa.unidades(), bolsa.memoria.unidades()]).toEqual([510, 'STOCK', 3, 0]);
    expect(cart.getOrderItems()).toEqual([{ productId: 1, quantity: 2, unitPricePen: 130 }]);
    expect(cart.getPromoLines()).toEqual([{ promotionId: 7, quantity: 1 }]);
    expect(await avisoEnCarrito()).toBe('');
  });
  it('por encargo vuelve aunque el consolidado haya cerrado (el carrito ya lo bloquea y lo dice)', async () => {
    const { bolsa, cart } = await abrir({ productos: lista(perfume(1)), abierto: false }, { canal: 'CONSOLIDADO', perfumes: [[1, 3]], packs: [] });
    expect([cart.itemCount(), cart.totalPen(), bolsa.pedidos()[0].listo]).toEqual([3, 270, false]);
  });
  it('lo que ya no está se quita y se avisa con qué falta hacer', async () => {
    const { cart } = await abrir({ productos: lista(perfume(1)) }, { canal: 'CONSOLIDADO', perfumes: [[1, 2], [99, 1]], packs: [] });
    expect([cart.itemCount(), guardado().perfumes]).toEqual([2, [[1, 2]]]);
    expect(await avisoEnCarrito()).toBe('1 producto de tu pedido ya no está disponible. Ya lo quitamos de tu pedido: agrega otro perfume para completar tu pedido.');
  });
  it('si cambió el canal no lo pasa solo a encargo: lo quita y lo explica', async () => {
    const { cart } = await abrir({ productos: lista(perfume(1), perfume(2)), stock: { 2: 1 } }, { canal: 'STOCK', perfumes: [[1, 1], [2, 4]], packs: [] });
    expect(cart.getOrderItems()).toEqual([{ productId: 2, quantity: 1, unitPricePen: 105 }]);
    const a = await avisoEnCarrito();
    expect(a).toContain('Perfume 1 ya no tiene entrega inmediata; ahora va por encargo, en un pedido aparte.');
    expect(a).toContain('De Perfume 2 queda 1 unidad: ajustamos tu cantidad.');
    expect(a).toMatch(/Ya lo quitamos de tu pedido\.$/);
  });
  it('pack agotado: se quita y, si no queda nada, invita al catálogo', async () => {
    const { cart } = await abrir({ productos: lista(perfume(1)), promos: [pack(7, [1], 0)] }, { canal: 'STOCK', perfumes: [], packs: [[7, 1]] });
    expect([cart.isEmpty(), guardado()]).toEqual([true, null]);
    expect(await avisoEnCarrito()).toContain('elige otro perfume en el catálogo');
  });
  it('con el backend caído no se pierde nada; al reintentar, vuelve', async () => {
    const memoria = { canal: 'STOCK', perfumes: [[1, 2]], packs: [[7, 1]] };
    let caido = true;
    const o = <T,>(v: T) => () => (caido ? throwError(() => new Error('500')) : of(v));
    const { bolsa, cart } = await abrir({ api: { getProducts: o([perfume(1)]), getRetailStock: o({ 1: 5 }), getActivePromotions: o([pack(7, [1])]) } as Montaje['api'] }, memoria);
    expect([cart.isEmpty(), bolsa.unidades(), bolsa.vacia(), bolsa.memoria.fallo(), guardado()]).toEqual([true, 3, false, true, memoria]);
    caido = false;
    bolsa.memoria.reintentar();
    await asentar();
    expect([cart.itemCount(), bolsa.unidades(), bolsa.memoria.fallo(), guardado()]).toEqual([3, 3, false, memoria]);
  });
  it('si solo falla el stock, no se interpreta como agotado; una lista vacía tampoco', async () => {
    const memoria = { canal: 'STOCK', perfumes: [[1, 2]], packs: [] };
    await abrir({ productos: lista(perfume(1)), api: { getRetailStock: () => throwError(() => new Error('500')) } }, memoria);
    expect([guardado(), TestBed.inject(PerfumesService).estadoStock()]).toEqual([memoria, 'error']);
    await abrir({ productos: of([]), stock: { 1: 5 } }, memoria);
    expect(guardado()).toEqual(memoria);
  });
  it('un guardado dañado o manipulado no rompe la tienda', async () => {
    for (const m of ['{mal', '[]', { canal: 'OTRO', perfumes: [[1, 1]] }, { canal: 'STOCK', perfumes: [[1, -4], ['x', 2], [1, 5000], 3], packs: 'x' }]) {
      const { cart } = await abrir({ productos: lista(perfume(1)), stock: { 1: 5 } }, m);
      expect(cart.isEmpty()).toBe(true);
    }
  });
});
