import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { CartService } from '../../services/cart.service';
import { Order, OrderRequest, Product } from '../../models/api.models';
import { SHALOM_AGENCIES } from '../../data/shalom-agencies';
import { AvisoPromosStore } from './aviso-promos.store';
import { EditarPedidoStore } from './editar-pedido.store';
import { FichaPerfumeStore, PromocionStore } from './ficha-perfume.store';
import { PedidoStore } from './pedido.store';
import { ApplicationRef } from '@angular/core';
import { Montaje, montar, pack, perfume } from './pruebas.ayuda';

const MSG = '«Lattafa Khamrah» ya no está disponible. Retíralo de tu pedido para continuar.';
const falla = (ids: number[]) => throwError(() => new HttpErrorResponse({ status: 400, error: { message: MSG, unavailableProductIds: ids } }));
const orden = (x: Partial<Order> = {}) => ({ orderCode: 'AS-0050', totalPen: 270, remainingPen: 210, items: [], clientName: 'Ana', clientPhone: '987 654 321', ...x }) as Order;

function abrir<T>(tipo: new () => T, m: Montaje = {}): { s: T; cart: CartService; abierto: ReturnType<typeof montar>['abierto'] } {
  const { abierto } = montar({ ...m, providers: [tipo] });
  return { s: TestBed.inject(tipo), cart: TestBed.inject(CartService), abierto };
}
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); TestBed.resetTestingModule(); });

describe('PedidoStore', () => {
  const llenar = (s: PedidoStore) => { s.nombre.set(' Ana '); s.celular.set('987654321'); };

  it('encargo: mínimo 3, separación S/ 20 por unidad y cuerpo de siempre', () => {
    let cuerpo: OrderRequest | null = null;
    const { s, cart } = abrir(PedidoStore, { api: { createOrder: (o) => { cuerpo = o; return of(orden()); } } });
    cart.addItem(perfume(1), 2, 'CONSOLIDADO', 90);
    expect([s.faltan(), s.puedeContinuar(), s.continuar(), s.separacion()]).toEqual([1, false, false, 40]);
    s.cambiarCantidad(1, 1);
    expect([s.continuar(), s.fase(), s.separacion()]).toEqual([true, 'datos', 60]);
    s.confirmar();
    expect(s.error()).toBe('Completa tu nombre y número de WhatsApp.');
    llenar(s);
    s.sumarAPedido.set(true);
    expect(s.revisar()).toContain('código de tu pedido anterior');
    s.codigoExistente.set(' as-0012 ');
    s.confirmar();
    expect(cuerpo).toEqual({
      clientName: 'Ana', clientPhone: '987654321', channel: 'CONSOLIDADO', deliveryMethod: 'LIMA', shippingName: '', shippingDni: '',
      shippingPhone: '', shippingAddress: '', shippingDepartment: '', shippingAgency: '',
      items: [{ productId: 1, quantity: 3, unitPricePen: 90 }], promotions: [], existingOrderCode: 'AS-0012',
    });
    expect([s.fase(), cart.isEmpty(), s.pedido()!.codigo, s.pedido()!.sumado]).toEqual(['listo', true, 'AS-0050', true]);
    const m = s.mensajeWhatsApp();
    for (const t of ['AS-0050', 'Por encargo (consolidado)', '- Lattafa Perfume 1 100ml x3: S/ 270.00', '*Separación (adelanto):* S/ 60.00', '*Resto por pagar:* S/ 210.00', 'Lima (coordinar)']) expect(m).toContain(t);
  });
  it('Shalom: pide receptor y agencia, y arma la dirección', () => {
    const { s, cart } = abrir(PedidoStore, { stock: { 1: 2 } });
    cart.addItem(perfume(1), 1, 'STOCK', 105);
    llenar(s);
    s.entrega.set('SHALOM');
    expect(s.revisar()).toBe('Completa los datos para el envío por Shalom.');
    s.recibeNombre.set('Luz'); s.recibeDni.set('12345678'); s.recibeCelular.set('999');
    expect(s.revisar()).toBe('Selecciona una agencia Shalom de la lista.');
    const a = SHALOM_AGENCIES.find((x) => x.departamento === 'Cusco')!;
    s.elegirDepartamento('Cusco'); s.elegirAgencia(a.nombre);
    expect(s.revisar()).toBe('');
    expect(s.cuerpo()).toMatchObject({ channel: 'STOCK', deliveryMethod: 'SHALOM', shippingDepartment: 'Cusco', shippingAgency: a.nombre, shippingAddress: `Shalom ${a.nombre} - ${a.direccion}` });
    s.elegirDepartamento('Tacna');
    expect(s.agencia()).toBeNull();
  });
  it('stock: sin mínimo, sin separación y con tope', () => {
    const { s, cart } = abrir(PedidoStore, { stock: { 1: 2 } });
    cart.addItem(perfume(1), 1, 'STOCK', 105);
    expect([s.puedeContinuar(), s.separacion()]).toEqual([true, 0]);
    expect(s.cambiarCantidad(1, 1).ok).toBe(true);
    expect(s.cambiarCantidad(1, 1).motivo).toBe('sin-stock');
    s.fijarCantidad(1, 99);
    expect(s.unidades()).toBe(2);
    s.fijarCantidad(1, NaN);
    expect(s.unidades()).toBe(1);
    cart.addPromo(pack(5, [1], 2));
    expect([s.cambiarCantidadPromo(5, 1).ok, s.cambiarCantidadPromo(5, 1).motivo]).toEqual([true, 'sin-stock']);
  });
  it('si el encargo cierra con el carrito lleno, no deja enviar', () => {
    const enviar = vi.fn(() => of(orden()));
    const { s, cart, abierto } = abrir(PedidoStore, { api: { createOrder: enviar } });
    cart.addItem(perfume(1), 3, 'CONSOLIDADO', 90);
    s.continuar(); llenar(s);
    abierto.set(false);
    s.confirmar();
    expect([s.bloqueado(), s.error(), enviar.mock.calls.length]).toEqual([true, 'El consolidado está cerrado. Espera la apertura del próximo.', 0]);
  });
  it('perfumes que ya no se venden: los quita y dice qué sigue', () => {
    const { s, cart } = abrir(PedidoStore, { api: { createOrder: () => falla([2]) } });
    llenar(s);
    cart.addItem(perfume(1), 3, 'CONSOLIDADO', 90); cart.addItem(perfume(2), 1, 'CONSOLIDADO', 90);
    s.continuar(); s.confirmar();
    expect([s.fase(), s.error()]).toEqual(['datos', '«Lattafa Khamrah» ya no está disponible. Ya lo quitamos de tu pedido: solo vuelve a pulsar «Confirmar pedido».']);
    cart.clear();
    cart.addItem(perfume(2), 3, 'CONSOLIDADO', 90);
    s.confirmar();
    expect([s.fase(), cart.isEmpty()]).toEqual(['bolsa', true]);
    expect(s.avisoRetirados()).toContain('elige otro perfume');
    expect(s.enviando()).toBe(false);
  });
  it('no envía dos veces con doble toque y avisa si falla la red', () => {
    const r = new Subject<Order>();
    const enviar = vi.fn((): Observable<Order> => r);
    const { s, cart } = abrir(PedidoStore, { api: { createOrder: enviar } });
    llenar(s);
    cart.addItem(perfume(1), 3, 'CONSOLIDADO', 90);
    s.confirmar(); s.confirmar();
    expect(enviar.mock.calls.length).toBe(1);
    r.error(new HttpErrorResponse({ status: 0 }));
    expect([s.error(), s.enviando(), cart.isEmpty()]).toEqual(['Error al crear el pedido. Intenta de nuevo.', false, false]);
  });
});

describe('EditarPedidoStore', () => {
  const mio = orden({ orderCode: 'AS-0012', items: [{ product: perfume(1), quantity: 2, unitPricePen: 90, subtotalPen: 180 }, { product: perfume(2), quantity: 1, unitPricePen: 90, subtotalPen: 90 }] });
  const entrar = (m: Montaje = {}) => {
    const r = abrir(EditarPedidoStore, { ...m, productos: of([perfume(1), perfume(2), perfume(3, { name: 'Asád', wholesalePricePen: 70 })]), api: { getOrderByCode: () => of(mio), ...m.api } });
    r.s.codigo.set(' as-0012 '); r.s.celular.set('987 654321');
    r.s.buscar();
    return r.s;
  };
  it('código que no existe (404 o 500) no culpa a la conexión', () => {
    for (const [status, texto, existe] of [[404, 'No encontramos un pedido con ese código.', true], [500, 'No encontramos un pedido con ese código.', true],
      [0, 'Revisa tu conexión', false], [503, 'Intenta otra vez en un momento', false]] as const) {
      TestBed.resetTestingModule();
      const { s } = abrir(EditarPedidoStore, { api: { getOrderByCode: () => throwError(() => new HttpErrorResponse({ status })) } });
      s.codigo.set('AS-9999'); s.celular.set('987654321'); s.buscar();
      expect(s.error(), String(status)).toContain(texto);
      expect(s.error().includes('conexión')).toBe(status === 0);
      expect([s.noExiste(), s.cargando()]).toEqual([existe, false]);
    }
  });
  it('exige que el celular coincida', () => {
    const { s } = abrir(EditarPedidoStore, { api: { getOrderByCode: () => of(mio) } });
    s.buscar();
    expect(s.error()).toContain('Ingresa tu código');
    s.codigo.set('AS-0012'); s.celular.set('111'); s.buscar();
    expect([s.paso(), s.error(), s.pedido()]).toEqual(['buscar', 'El número de celular no coincide con este pedido.', null]);
  });
  it('agrega, cambia, quita y calcula el adelanto extra', () => {
    let cuerpo: OrderRequest | null = null;
    const s = entrar({ api: { editOrderByClient: (o) => { cuerpo = o; return of(mio); } } });
    expect([s.paso(), s.unidades(), s.total()]).toEqual(['editar', 3, 270]);
    s.abrirAgregar(); s.busqueda.set('asad');
    expect(s.opciones().map((v) => v.perfume!.id)).toEqual([3]);
    s.elegir(s.opciones()[0].perfume as Product); s.elegir(perfume(3));
    s.cambiarCantidad(2, 1); s.cambiarCantidad(1, -5);
    expect([s.unidades(), s.unidadesNuevas(), s.separacionExtra(), s.resto()]).toEqual([5, 2, 40, 410 - 100]);
    s.abrirCambio(1);
    expect(s.opciones().map((v) => v.perfume!.id)).toEqual([2]);
    s.cerrarSelector(); s.quitar(1);
    s.guardar();
    expect(cuerpo).toEqual({ clientName: 'Ana', clientPhone: '987654321', existingOrderCode: 'AS-0012', items: [{ productId: 1, quantity: 2, unitPricePen: 90 }, { productId: 3, quantity: 2, unitPricePen: 70 }] });
    expect([s.paso(), s.mensaje().includes('S/ 20.00 adicional')]).toEqual(['listo', true]);
  });
  it('no disponibles: vuelve a la cantidad anterior o los quita', () => {
    const s = entrar({ api: { editOrderByClient: () => falla([1, 3]) } });
    s.abrirAgregar(); s.elegir(perfume(3)); s.cambiarCantidad(0, 3);
    s.guardar();
    expect(s.lineas().map((l) => [l.productId, l.quantity])).toEqual([[1, 2], [2, 1]]);
    expect(s.error()).toContain('Dejamos la cantidad que ya tenías separada.');
    s.quitar(0); s.quitar(0); s.guardar();
    expect(s.error()).toBe('El pedido debe tener al menos un producto.');
  });
  it('pedido de stock: precio y tope de stock, sin separación, y los packs suman al total', () => {
    const deStock = orden({ orderCode: 'AS-0013', channel: 'STOCK', items: [{ product: perfume(1), quantity: 1, unitPricePen: 100, subtotalPen: 100 }],
      promos: [{ promotionId: 1, promoName: 'Pack 1', quantity: 1, unitPricePen: 200, subtotalPen: 200 }] } as unknown as Partial<Order>);
    const s = entrar({ abierto: false, stock: { 1: 1, 3: 2 }, api: { getOrderByCode: () => of(deStock) } });
    expect([s.esStock(), s.bloqueado(), s.total(), s.separacion(), s.packs().length]).toEqual([true, false, 300, 0, 1]);
    expect(s.opciones().map((v) => v.perfume!.id)).not.toContain(2);
    s.abrirAgregar(); s.elegir(perfume(3));
    expect(s.lineas()[1].unitPrice).toBe(105);
    expect([s.cambiarCantidad(1, 1).ok, s.cambiarCantidad(1, 1).ok, s.lineas()[1].quantity]).toEqual([true, false, 2]);
  });
  it('encargo con el consolidado cerrado: se ve, pero no se cambia', () => {
    const s = entrar({ abierto: false, api: { getOrderByCode: () => of({ ...mio, channel: 'CONSOLIDADO' } as Order) } });
    expect([s.paso(), s.bloqueado()]).toEqual(['editar', true]);
  });
});

describe('FichaPerfumeStore y PromocionStore', () => {
  it('con el encargo cerrado abre en entrega inmediata y limita la cantidad', () => {
    const { s, cart } = abrir(FichaPerfumeStore, { productos: of([perfume(1), perfume(2)]), stock: { 1: 2 }, abierto: false, api: { getProduct: (id) => of(perfume(id)) } });
    s.cargar(1);
    expect([s.estado(), s.canal()!.canal, s.precio(), s.puedeComprar()]).toEqual(['listo', 'STOCK', 105, true]);
    s.elegirCanal('CONSOLIDADO');
    expect(s.canal()!.canal).toBe('STOCK');
    expect([s.cambiarCantidad(1).ok, s.cambiarCantidad(1).motivo, s.cantidad()]).toEqual([true, 'sin-stock', 2]);
    expect(s.agregar().ok).toBe(true);
    expect([cart.totalPen(), s.cantidad(), s.similares().length]).toEqual([210, 1, 1]);
    s.cargar(2);
    expect([s.puedeComprar(), s.agregar().motivo]).toEqual([false, 'encargo-cerrado']);
  });
  it('con los dos canales abiertos se puede elegir', () => {
    const { s, cart } = abrir(FichaPerfumeStore, { stock: { 1: 2 }, api: { getProduct: (id) => of(perfume(id)) } });
    s.cargar(1);
    s.elegirCanal('CONSOLIDADO'); s.cambiarCantidad(4);
    expect([s.precio(), s.cantidad()]).toEqual([90, 5]);
    s.agregar();
    expect([cart.catalogType(), cart.totalPen()]).toEqual(['CONSOLIDADO', 450]);
  });
  it('404 = ya no existe; otro error = reintentar; llega tarde = se ignora', () => {
    const lentos = new Map<number, Subject<Product>>([[1, new Subject()], [2, new Subject()]]);
    const { s } = abrir(FichaPerfumeStore, { api: { getProduct: (id) => (id === 4 ? throwError(() => ({ status: 404 })) : id === 5 ? throwError(() => ({ status: 0 })) : lentos.get(id)!) } });
    s.cargar(4); expect(s.estado()).toBe('no-existe');
    s.cargar(5); expect(s.estado()).toBe('error');
    s.cargar(NaN); expect(s.estado()).toBe('no-existe');
    s.cargar(1); s.cargar(2);
    lentos.get(2)!.next(perfume(2)); lentos.get(1)!.next(perfume(1));
    expect(s.producto()!.id).toBe(2);
  });
  it('promoción: agotada, inexistente y agregar', () => {
    const { s, cart } = abrir(PromocionStore, { api: { getPromotion: (id) => (id === 9 ? throwError(() => ({ status: 404 })) : of(pack(id, [1], id === 2 ? 0 : 1))) } });
    s.cargar(9); expect(s.estado()).toBe('no-existe');
    s.cargar(2); expect([s.agotada(), s.agregar().ok]).toEqual([true, false]);
    s.cargar(1); expect([s.agregar().ok, cart.promoItems().length]).toEqual([true, 1]);
  });
});

describe('AvisoPromosStore', () => {
  it('sale una vez por sesión', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let { s } = abrir(AvisoPromosStore, { promos: [pack(1, [1])] });
    TestBed.inject(ApplicationRef).tick();
    expect(s.visible()).toBeNull();
    vi.advanceTimersByTime(1300);
    expect(s.visible()).toMatchObject({ tipo: 'promo' });
    s.cerrar();
    expect([s.visible(), sessionStorage.getItem('promo_popup_seen')]).toEqual([null, '1']);
  });
});
