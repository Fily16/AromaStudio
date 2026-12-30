import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { CartService } from '../../services/cart.service';
import { Order, OrderRequest, Product } from '../../models/api.models';
import { SHALOM_AGENCIES } from '../../data/shalom-agencies';
import { DISTRITOS_LIMA, distritoEscrito } from '../../data/distritos-lima';
import { AvisosPerfumesService } from './avisos-perfumes.service';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { EditarPedidoStore } from './editar-pedido.store';
import { FichaPerfumeStore, PromocionStore } from './ficha-perfume.store';
import { PedidoListoComponent } from '../paginas/carrito/pedido-listo.component';
import { PROVINCIA } from './envio.service';
import { PedidoGuardado, mensajePedido } from './pedido-guardado';
import { ESPERA_MS, PedidoStore } from './pedido.store';
import { ApplicationRef, signal } from '@angular/core';
import { Montaje, montar, pack, perfume, precioFijo } from './pruebas.ayuda';

const MSG = '«Lattafa Khamrah» ya no está disponible. Retíralo de tu pedido para continuar.';
const falla = (ids: number[]) => throwError(() => new HttpErrorResponse({ status: 400, error: { message: MSG, unavailableProductIds: ids } }));
const orden = (x: Partial<Order> = {}) => ({ orderCode: 'AS-0050', totalPen: 270, remainingPen: 210, items: [], clientName: 'Ana', clientPhone: '987 654 321', ...x }) as Order;

function abrir<T>(tipo: new () => T, m: Montaje = {}): { s: T; cart: CartService; abierto: ReturnType<typeof montar>['abierto'] } {
  const { abierto } = montar({ ...m, providers: [tipo] });
  return { s: TestBed.inject(tipo), cart: TestBed.inject(CartService), abierto };
}
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); TestBed.resetTestingModule(); });

describe('PedidoStore', () => {
  const llenar = (s: PedidoStore) => { s.nombre.set(' Ana '); s.celular.set('987654321'); s.entrega.set('LIMA'); s.distrito.set(' san  martin de porres '); };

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
      requestKey: expect.stringMatching(/^[a-f0-9]{32}$/), clientName: 'Ana', clientPhone: '987654321', channel: 'CONSOLIDADO', deliveryMethod: 'LIMA', shippingName: '', shippingDni: '',
      shippingPhone: '', shippingAddress: 'San Martín de Porres', shippingDepartment: '', shippingAgency: '',
      items: [{ productId: 1, quantity: 3, unitPricePen: 90 }], promotions: [], existingOrderCode: 'AS-0012',
    });
    expect([s.fase(), cart.isEmpty(), s.pedido()!.codigo, s.pedido()!.sumado]).toEqual(['listo', true, 'AS-0050', true]);
    const m = s.mensajeWhatsApp();
    for (const t of ['AS-0050', 'Por encargo (consolidado)', '- Lattafa Perfume 1 100ml x3: S/ 270.00', '*Separación (adelanto):* S/ 60.00', '*Resto por pagar:* S/ 210.00', 'Lima (coordinar)\nDistrito: San Martín de Porres']) expect(m).toContain(t);
  });
  it('Lima: pide el distrito, acepta otro texto y lo recuerda; un pedido sin distrito se ve como antes', () => {
    const { s, cart } = abrir(PedidoStore, { stock: { 1: 2 }, api: { createOrder: () => throwError(() => ({ status: 503 })) } });
    cart.addItem(perfume(1), 1, 'STOCK', 105);
    llenar(s); s.distrito.set('  ');
    expect(s.revisar()).toBe('Elige a dónde te lo enviamos.');
    s.distrito.set('Huachipa *norte*');
    s.confirmar();
    const ventana = vi.spyOn(window, 'open').mockReturnValue(null);
    s.enviarSinCodigo();
    expect([s.cuerpo().shippingAddress, decodeURIComponent(ventana.mock.calls[0][0] as string).includes('Distrito: Huachipa norte\n')]).toEqual(['Huachipa *norte*', true]);
    const v = TestBed.runInInjectionContext(() => new PedidoStore());
    expect(v.distrito()).toBe('Huachipa *norte*');
    v.olvidarDatos();
    expect(v.distrito()).toBe('');
    s.entrega.set('SHALOM');
    expect(s.cuerpo().shippingAddress).toBe('');
    const viejo = { codigo: 'AS-0001', lineas: [], belleza: null, totalEnviado: 0, separacion: 0, resto: 0, cliente: { nombre: 'Ana', celular: '9' }, entrega: { tipo: 'LIMA', nombre: '', destino: '', telefono: '' } };
    const m = mensajePedido(viejo as unknown as PedidoGuardado);
    expect([m.includes('*Entrega:* Lima (coordinar)\n\nQuiero'), m.includes('Distrito')]).toEqual([true, false]);
  });
  it('distritos: 43 de Lima y 7 del Callao, sin repetir', () => {
    expect([DISTRITOS_LIMA.length, new Set(DISTRITOS_LIMA).size, distritoEscrito('RIMAC'), distritoEscrito('mi peru')]).toEqual([50, 50, 'Rímac', 'Mi Perú']);
  });
  it('Shalom: pide receptor y agencia, y arma la dirección', () => {
    const { s, cart } = abrir(PedidoStore, { stock: { 1: 2 } });
    cart.addItem(perfume(1), 1, 'STOCK', 105);
    llenar(s);
    s.entrega.set('SHALOM');
    expect(s.revisar()).toBe('Elige tu agencia Shalom, o toca «No veo mi agencia».');
    const a = SHALOM_AGENCIES.find((x) => x.departamento === 'Cusco')!;
    s.elegirDepartamento('Cusco'); s.elegirAgencia(a.nombre);
    expect(s.revisar()).toBe('Escribe tu DNI.');
    s.recibeDni.set('12345678');
    expect(s.revisar()).toBe('');
    expect(s.cuerpo()).toMatchObject({ channel: 'STOCK', deliveryMethod: 'SHALOM', shippingDepartment: 'Cusco', shippingAgency: a.nombre, shippingAddress: `Shalom ${a.nombre} - ${a.direccion}`, shippingName: 'Ana', shippingPhone: '987654321', shippingDni: '12345678' });
    s.cambiarQuienRecibe(true);
    expect([s.recibeDni(), s.revisar()]).toEqual(['', 'Escribe el nombre y el celular de quien recibe.']);
    s.recibeNombre.set('Luz'); s.recibeCelular.set('999');
    expect(s.revisar()).toBe('Escribe el DNI de quien recibe.');
    s.recibeDni.set('87654321');
    expect(s.revisar()).toBe('');
    expect(s.cuerpo()).toMatchObject({ clientName: 'Ana', shippingName: 'Luz', shippingPhone: '999', shippingDni: '87654321' });
    s.cambiarQuienRecibe(false);
    expect([s.recibeDni(), s.recibeNombre(), s.recibeCelular()]).toEqual(['', '', '']);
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
  it('no envía dos veces con doble toque y si falla la red ofrece salir sin código', () => {
    const r = new Subject<Order>();
    const enviar = vi.fn((): Observable<Order> => r);
    const { s, cart } = abrir(PedidoStore, { api: { createOrder: enviar } });
    llenar(s);
    cart.addItem(perfume(1), 3, 'CONSOLIDADO', 90);
    s.confirmar(); s.confirmar();
    expect(enviar.mock.calls.length).toBe(1);
    r.error(new HttpErrorResponse({ status: 0 }));
    expect([s.error(), s.sinRegistro(), s.pudoRegistrarse(), s.enviando(), cart.isEmpty()]).toEqual(['', true, true, false, false]);
  });
});

describe('un solo pedido registrado', () => {
  const TOCOBO = 'tocobo-cica-cooling-sun-stick'; // 64 / 59 / 54
  const renglon = (quantity: number, unitPricePen: number) => ({ id: 1, slug: TOCOBO, productName: 'Tocobo', quantity, unitPricePen, subtotalPen: quantity * unitPricePen });
  type Enviar = (o: OrderRequest) => Observable<Order>;
  const armar = (enviar: Enviar, { perfumes = 1, belleza = 6, ...m }: Montaje & { perfumes?: number; belleza?: number } = {}) => {
    const crear = vi.fn(enviar);
    const r = abrir(PedidoStore, { stock: { 1: 2 }, ...m, api: { createOrder: crear, ...m.api } });
    const b = TestBed.inject(BolsaBellezaService);
    if (belleza) b.fijar(TOCOBO, belleza);
    if (perfumes) r.cart.addItem(perfume(1), perfumes, 'STOCK', 105);
    r.s.nombre.set('Ana'); r.s.celular.set('987654321'); r.s.entrega.set('LIMA'); r.s.distrito.set('Lince');
    return { ...r, belleza: b, crear, ventana: vi.spyOn(window, 'open').mockReturnValue(null) };
  };
  /** Otra visita: mismo navegador, servicios nuevos. */
  const recargar = (enviar: Enviar = () => of(orden())) => {
    const guardado = { ...localStorage };
    TestBed.resetTestingModule();
    montar({ api: { createOrder: enviar }, providers: [PedidoStore] });
    Object.entries(guardado).forEach(([k, v]) => localStorage.setItem(k, v as string));
    return TestBed.inject(PedidoStore);
  };
  const caida = (status: number) => () => throwError(() => new HttpErrorResponse({ status }));
  const texto = (v: { mock: { calls: unknown[][] } }, n = 0) => decodeURIComponent(String(v.mock.calls[n][0]));

  it('belleza y perfumes: un registro, un código y un solo mensaje', () => {
    const { s, belleza, cart, crear, ventana } = armar(() => of(orden({ totalPen: 459, beautyItems: [renglon(6, 59)] })));
    expect([s.continuar(), s.ahora(), s.soloBelleza()]).toEqual([true, { belleza: 354, perfumes: 105, total: 459, unidades: 7 }, false]);
    s.confirmar();
    expect(crear.mock.calls[0][0]).toMatchObject({ channel: 'STOCK', items: [{ productId: 1, quantity: 1 }], beautyItems: [{ slug: TOCOBO, quantity: 6 }] });
    expect(s.pedido()).toMatchObject({ codigo: 'AS-0050', canal: 'STOCK', totalPedido: 459, totalEnviado: 105, resto: 0, cambioPrecio: false, cambioDatos: false });
    const m = s.mensajeWhatsApp();
    for (const t of ['Mi código de pedido es *AS-0050*', '- Lattafa Perfume 1 100ml x1: S/ 105.00', '*Total perfumes:* S/ 105.00', '*Belleza:*',
      '- 6 x Tocobo Cica Cooling Sun Stick (18 g): S/ 59.00 c/u = S/ 354.00', '*Total belleza:* S/ 354.00 (6 unidades, precio desde 6)', '*Total:* S/ 459.00']) expect(m).toContain(t);
    expect([belleza.vacia(), cart.isEmpty(), belleza.porConfirmar()]).toEqual([true, true, false]);
    expect(belleza.ultimo()).toMatchObject({ confirmado: true, codigo: 'AS-0050', unidades: 6 });
    expect(decodeURIComponent(belleza.enlaceUltimo())).toContain('mi pedido AS-0050 del');
    s.enviarWhatsApp(); s.enviarWhatsApp();
    expect([ventana.mock.calls.length, texto(ventana, 1).includes('*Belleza:*'), belleza.vacia()]).toEqual([2, true, true]);
  });
  it('solo belleza: mismo camino, sin hablar de encargo ni separación', () => {
    const { s, crear } = armar(() => of(orden({ totalPen: 128, remainingPen: 128, beautyItems: [renglon(2, 64)] })), { perfumes: 0, belleza: 2 });
    expect([s.continuar(), s.fase(), s.soloBelleza(), s.perfumesEsperan(), s.separacion(), s.resto()]).toEqual([true, 'datos', true, '', 0, 0]);
    s.confirmar();
    expect(crear.mock.calls[0][0]).toMatchObject({ channel: 'STOCK', items: [], promotions: [], beautyItems: [{ slug: TOCOBO, quantity: 2 }] });
    expect(s.pedido()).toMatchObject({ canal: null, totalPedido: 128, totalEnviado: 0, resto: 0, separacion: 0 });
    expect(s.mensajeWhatsApp()).toContain('*Total sin envío:* S/ 128.00 (2 unidades)');
    expect(s.mensajeWhatsApp()).not.toMatch(/encargo|consolidado|stock|Separación|Resto|perfume/i);
  });
  it('sin belleza el mensaje es el de siempre', () => {
    const { s } = armar(() => of(orden({ totalPen: 105 })), { belleza: 0 });
    s.confirmar();
    for (const t of ['Mi código de pedido es *AS-0050*', '*Mi pedido:*', '*Total:* S/ 105.00']) expect(s.mensajeWhatsApp()).toContain(t);
    expect(s.mensajeWhatsApp()).not.toMatch(/belleza/i);
  });
  it('encargo cerrado o bajo el mínimo: sale la belleza y los perfumes se quedan', () => {
    for (const abierto of [true, false]) {
      const { s, cart, crear } = armar(() => of(orden({ totalPen: 354, beautyItems: [renglon(6, 59)] })), { perfumes: 0, abierto });
      cart.addItem(perfume(2), abierto ? 2 : 3, 'CONSOLIDADO', 90);
      expect(s.perfumesEsperan()).toContain(abierto ? 'Te falta 1 unidad' : 'encargo está cerrado');
      expect([s.continuar(), s.ahora().total, s.separacion()]).toEqual([true, 354, 0]);
      s.confirmar();
      expect(crear.mock.calls[0][0].items).toEqual([]);
      expect([s.fase(), cart.itemCount(), s.pedido()!.canal]).toEqual(['listo', abierto ? 2 : 3, null]);
      TestBed.resetTestingModule();
    }
  });
  it('si el encargo cierra mientras llena sus datos, avisa antes de registrar solo la belleza', () => {
    const { s, cart, abierto, crear } = armar(() => of(orden({ totalPen: 354, beautyItems: [renglon(6, 59)] })), { perfumes: 0 });
    cart.addItem(perfume(2), 3, 'CONSOLIDADO', 90);
    s.continuar(); abierto.set(false); s.confirmar();
    expect([crear.mock.calls.length, s.error().includes('Tus perfumes se quedan en la bolsa')]).toEqual([0, true]);
    s.confirmar();
    expect([crear.mock.calls.length, s.fase(), cart.itemCount()]).toEqual([1, 'listo', 3]);
  });
  it('manda el precio del servidor, y se avisa si cambió', () => {
    const { s } = armar(() => of(orden({ totalPen: 105 + 6 * 61, beautyItems: [renglon(6, 61)] })));
    s.confirmar();
    expect(s.pedido()).toMatchObject({ cambioPrecio: true, totalEnviado: 105, belleza: { total: 366, renglones: [{ precioUnidad: 61, subtotal: 366 }] } });
    expect(s.mensajeWhatsApp()).toContain('S/ 61.00 c/u = S/ 366.00');
  });
  it('sumar a otro pedido: el tramo cuenta lo anterior y no se anuncia como cambio', () => {
    const { s } = armar(() => of(orden({ totalPen: 354, beautyItems: [renglon(6, 59)] })), { perfumes: 0, belleza: 2 });
    s.sumarAPedido.set(true); s.codigoExistente.set('as-0050'); s.confirmar();
    expect(s.pedido()).toMatchObject({ sumado: true, totalPedido: 354, cambioPrecio: false, belleza: { unidades: 2, total: 118, tramo: 6 } });
  });
  describe('sumar a otro pedido: los montos son los del pedido entero', () => {
    const linea = (quantity: number, precio: number) => ({ id: 1, product: perfume(9), quantity, unitPricePen: precio, subtotalPen: quantity * precio });
    /** Lo que ve en pantalla y lo que manda, después de sumar. */
    const sumar = (o: Partial<Order>, { destino = 'Lince', pago = 'recibir', encargo = 0, ...m }: { destino?: string; pago?: 'recibir' | 'antes'; encargo?: number; perfumes?: number; belleza?: number } = {}) => {
      const { s, cart } = armar(() => of(orden({ orderCode: 'AS-0001', channel: 'STOCK', depositAmountPen: 0, promos: [], ...o } as Partial<Order>)), m);
      if (encargo) cart.addItem(perfume(2), encargo, 'CONSOLIDADO', 90);
      if (destino === PROVINCIA) { s.entrega.set('SHALOM'); s.recibeDni.set('45678912'); s.departamento.set('Ayacucho'); s.agencia.set(SHALOM_AGENCIES.find((a) => a.departamento === 'Ayacucho')!); } else s.distrito.set(destino);
      s.pagoElegido.set(pago); s.sumarAPedido.set(true); s.codigoExistente.set('as-0001'); s.confirmar();
      const f = TestBed.createComponent(PedidoListoComponent); f.detectChanges();
      const limpio = (x: string) => x.replace(/[\s\u00a0]+/g, ' ').trim(), el: HTMLElement = f.nativeElement;
      return { p: s.pedido()!, filas: Object.fromEntries([...el.querySelectorAll('dl > div')].map((d) => [limpio(d.querySelector('dt')!.textContent!), limpio(d.querySelector('dd')!.textContent!)])), ve: limpio(el.textContent!), manda: limpio(s.mensajeWhatsApp()) };
    };
    const dice = (x: string, si: string[], no: string[] = []) => { for (const t of si) expect(x).toContain(t); for (const t of no) expect(x).not.toContain(t); };

    it('belleza sobre perfumes en stock: el caso que se vio, con envío gratis alcanzado', () => {
      const r = sumar({ totalPen: 466, items: [linea(2, 115)], beautyItems: [renglon(4, 59)], payOnDelivery: true, freeShipping: true }, { perfumes: 0, belleza: 4 });
      expect(r.filas).toEqual({ 'Lo que agregaste': 'S/ 236', 'Lo que ya tenías': 'S/ 230', 'Nuevo total': 'S/ 466' });
      dice(r.ve, ['Agregamos esto a tu pedido AS-0001', 'Envío a Lince: gratis.', 'Pagas S/ 466 (envío gratis) cuando te entregamos el pedido completo'], ['Pagas S/ 236']);
      dice(r.manda, ['Agregué esto a mi pedido *AS-0001*', '*Agregado ahora:* S/ 236.00 (4 unidades)', '*Ya tenía:* S/ 230.00', '*Nuevo total del pedido:* S/ 466.00', '*Envío:* gratis', '*Pago:* al recibir'], ['*Total:*', 'sin envío']);
    });
    it('belleza sobre belleza, sin llegar al envío gratis: el envío va una sola vez y sobre el total', () => {
      const r = sumar({ totalPen: 128, beautyItems: [renglon(2, 64)], payOnDelivery: true, freeShipping: false }, { perfumes: 0, belleza: 1 });
      expect(r.filas).toEqual({ 'Lo que agregaste': 'S/ 64', 'Lo que ya tenías': 'S/ 64', 'Nuevo total sin envío': 'S/ 128', 'Envío a Lince': 'S/ 15', 'Nuevo total con envío': 'S/ 143' });
      dice(r.ve, ['Pagas S/ 143 (con envío)']); dice(r.manda, ['*Nuevo total del pedido sin envío:* S/ 128.00', '*Envío:* S/ 15.00', '*Nuevo total con envío:* S/ 143.00']);
    });
    it('perfumes en stock sobre belleza, pagando antes: todo el pedido, y lo ya pagado se descuenta', () => {
      const r = sumar({ totalPen: 169, items: [linea(1, 105)], beautyItems: [renglon(1, 64)], payOnDelivery: false, freeShipping: false }, { perfumes: 1, belleza: 0, pago: 'antes' });
      expect([r.filas['Nuevo total con envío'], r.p.alRecibir, r.ve.includes('Pagas al recibir')]).toEqual(['S/ 184', false, false]);
      dice(r.ve, ['Si ya pagaste una parte de este pedido, se descuenta.']); dice(r.manda, ['*Nuevo total con envío:* S/ 184.00', '*Pago:* antes del envío']);
    });
    it('belleza sobre un encargo: al recibir solo la belleza y su envío; la separación y el resto, los del pedido', () => {
      const r = sumar({ channel: 'CONSOLIDADO', totalPen: 334, depositAmountPen: 60, remainingPen: 274, items: [linea(3, 90)], beautyItems: [renglon(1, 64)], payOnDelivery: true, freeShipping: false }, { perfumes: 0, belleza: 1 });
      expect(r.filas).toMatchObject({ 'Lo que agregaste': 'S/ 64', 'Lo que ya tenías': 'S/ 270', 'Nuevo total con envío': 'S/ 349', 'Separación de los perfumes (S/ 20 por unidad de perfume)': 'S/ 60', 'Resto de los perfumes': 'S/ 210' });
      dice(r.ve, ['La belleza y su envío se pagan al recibir: S/ 79 (con envío)'], ['No tienes que adelantar nada']);
      dice(r.manda, ['*Separación (adelanto):* S/ 60.00', '*Resto de los perfumes:* S/ 210.00', 'belleza y su envío al recibir; perfumes por encargo, antes'], ['de lo agregado']);
    });
    it('encargo sobre encargo con belleza: conserva el pago al recibir de la belleza y dice las dos separaciones', () => {
      const r = sumar({ channel: 'CONSOLIDADO', totalPen: 604, depositAmountPen: 120, remainingPen: 484, items: [linea(6, 90)], beautyItems: [renglon(1, 64)], payOnDelivery: true, freeShipping: false }, { perfumes: 0, belleza: 0, encargo: 3 });
      expect(r.filas).toMatchObject({ 'Lo que agregaste': 'S/ 270', 'Lo que ya tenías': 'S/ 334', 'Separación de los perfumes (S/ 20 por unidad de perfume)': 'S/ 120', 'Separación de lo que agregaste': 'S/ 60', 'Resto de los perfumes': 'S/ 420' });
      expect(r.p.alRecibir).toBe(true); dice(r.ve, ['se pagan al recibir: S/ 79 (con envío)']);
      dice(r.manda, ['*Separación (adelanto):* S/ 120.00 (de lo agregado: S/ 60.00)', '*Resto de los perfumes:* S/ 420.00', '*Pago:* belleza y su envío al recibir']);
    });
    it('provincia: el envío cuenta las unidades de todo el pedido, y manda el monto del servidor si viene', () => {
      const base = { beautyItems: [renglon(7, 59)], totalPen: 413, payOnDelivery: false, freeShipping: false };
      const r = sumar(base, { perfumes: 0, belleza: 1, destino: PROVINCIA });
      expect([r.filas['Envío por Shalom'], r.filas['Nuevo total con envío']]).toEqual(['desde S/ 20', 'desde S/ 433']); dice(r.manda, ['*Nuevo total con envío:* desde S/ 433.00']);
      TestBed.resetTestingModule();
      const q = sumar({ ...base, shippingPen: 28 } as Partial<Order>, { perfumes: 0, belleza: 1, destino: PROVINCIA });
      expect([q.filas['Envío por Shalom'], q.filas['Nuevo total con envío']]).toEqual(['S/ 28', 'S/ 441']); dice(q.manda, ['*Nuevo total con envío:* S/ 441.00']);
    });
    it('al recargar sigue igual; sin respuesta del servidor dice a qué pedido se suma y solo lo agregado', () => {
      const a = sumar({ totalPen: 128, beautyItems: [renglon(2, 64)], payOnDelivery: true, freeShipping: false }, { perfumes: 0, belleza: 1 });
      expect(recargar().mensajeWhatsApp().replace(/[\s\u00a0]+/g, ' ')).toBe(a.manda); TestBed.resetTestingModule();
      const { s, ventana } = armar(caida(503), { perfumes: 0, belleza: 1 });
      s.sumarAPedido.set(true); s.codigoExistente.set('as-0001'); s.confirmar(); s.enviarSinCodigo();
      dice(texto(ventana), ['Quiero agregar esto a mi pedido *AS-0001*', '*Agregado ahora:* S/ 64.00'], ['Nuevo total', 'Ya tenía']);
    });
  });
  it('servidor que todavía no conoce la belleza: no se pierde del mensaje ni del total', () => {
    const { s } = armar(() => of(orden({ totalPen: 105 })));
    s.confirmar();
    expect([s.pedido()!.totalEnviado, s.pedido()!.belleza!.total, s.pedido()!.cambioPrecio]).toEqual([105, 354, false]);
  });
  it('red caída, 5xx o sin respuesta: no es un error del cliente, y reintentar usa la misma clave', () => {
    for (const [status, pudo] of [[0, true], [502, true], [500, false], [503, false]] as const) {
      const { s, belleza, crear } = armar(caida(status));
      s.confirmar(); s.confirmar();
      expect([s.error(), s.sinRegistro(), s.pudoRegistrarse(), s.enviando(), belleza.unidades(), s.pedido()]).toEqual(['', true, pudo, false, 6, null]);
      const [a, b] = crear.mock.calls.map(([o]) => o.requestKey);
      expect(a).toBe(b);
      belleza.fijar(TOCOBO, 5); s.confirmar();
      expect(crear.mock.calls[2][0].requestKey).not.toBe(a);
      TestBed.resetTestingModule();
    }
  });
  it('se cansa de esperar, y al reintentar llega el mismo pedido', () => {
    vi.useFakeTimers();
    let n = 0;
    const { s } = armar(() => (n++ ? of(orden({ totalPen: 459, beautyItems: [renglon(6, 59)], detailsChanged: true })) : new Subject<Order>()));
    s.confirmar(); vi.advanceTimersByTime(ESPERA_MS - 1);
    expect([s.enviando(), s.sinRegistro()]).toEqual([true, false]);
    vi.advanceTimersByTime(1);
    expect([s.enviando(), s.sinRegistro(), s.pudoRegistrarse()]).toEqual([false, true, true]);
    s.confirmar();
    expect([s.sinRegistro(), s.fase(), s.pedido()!.cambioDatos]).toEqual([false, 'listo', true]);
    expect(s.mensajeWhatsApp()).toContain('Corregí mis datos');
  });
  it('sin respuesta y con otra bolsa: el mensaje dice que vale solo el último', () => {
    let n = 0;
    const { s, belleza } = armar(() => (n++ ? of(orden({ totalPen: 105 + 5 * 64, beautyItems: [renglon(5, 64)] })) : caida(0)()));
    s.confirmar(); belleza.fijar(TOCOBO, 5); s.confirmar();
    expect(s.mensajeWhatsApp()).toContain('vale solo este pedido');
  });
  it('enviar sin código: dice que pudo registrarse, no vacía nada hasta que la persona confirma', () => {
    const { s, belleza, cart, ventana, crear } = armar(caida(0));
    s.enviarSinCodigo(); s.confirmar(); s.enviarSinCodigo();
    expect(ventana).toHaveBeenCalledTimes(1);
    for (const t of ['no me dio un código', 'puede que el pedido ya les haya llegado', '*Total:* S/ 459.00']) expect(texto(ventana)).toContain(t);
    expect(texto(ventana)).not.toContain('AS-');
    expect([s.sinCodigoAbierto(), belleza.unidades(), cart.itemCount()]).toEqual([true, 6, 1]);
    const antes = crear.mock.calls[0][0].requestKey;
    s.terminarSinCodigo();
    expect([s.fase(), s.sinRegistro(), belleza.vacia(), cart.isEmpty(), belleza.ultimo()!.codigo]).toEqual(['bolsa', false, true, true, '']);
    belleza.fijar(TOCOBO, 6); cart.addItem(perfume(1), 1, 'STOCK', 105); s.confirmar();
    expect(crear.mock.calls[1][0].requestKey).not.toBe(antes);
  });
  it('error del cliente (400): se corrige y no ofrece salir sin código', () => {
    const { s } = armar(() => throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'El celular debe coincidir con el pedido original.' } })));
    s.confirmar();
    expect([s.error(), s.sinRegistro()]).toEqual(['El celular debe coincidir con el pedido original.', false]);
  });
  it('recuerda los datos y el pedido al recargar, nunca el DNI', () => {
    const { s } = armar(() => of(orden({ totalPen: 459, beautyItems: [renglon(6, 59)] })));
    const a = SHALOM_AGENCIES.find((x) => x.departamento === 'Cusco')!;
    s.entrega.set('SHALOM'); s.elegirDepartamento(a.departamento); s.agencia.set(a); s.cambiarQuienRecibe(true); s.recibeDni.set('45678912'); s.recibeNombre.set('Luz'); s.recibeCelular.set('999');
    s.confirmar();
    expect(JSON.stringify({ ...localStorage })).not.toContain('45678912');
    const v = recargar();
    expect([v.fase(), v.pedido()!.codigo, v.pedido()!.belleza!.renglones[0].producto.nombreCorto, v.nombre(), v.celular(), v.entrega(), v.agencia()?.nombre, v.recibeOtro() && v.recibeNombre(), v.recibeDni()])
      .toEqual(['listo', 'AS-0050', 'Cica Cooling Sun Stick', 'Ana', '987654321', 'SHALOM', a.nombre, 'Luz', '']);
    expect(v.mensajeWhatsApp()).toContain(`Destino: Cusco - ${a.nombre}`);
    expect(v.mensajeWhatsApp()).not.toContain('DNI');
    TestBed.inject(BolsaBellezaService).fijar(TOCOBO, 1); // empieza otra compra
    const w = recargar();
    expect([w.fase(), w.pedido(), w.nombre()]).toEqual(['bolsa', null, 'Ana']);
    w.olvidarDatos();
    expect([recargar().nombre(), w.agencia()]).toEqual(['', null]);
  });
  it('con precio fijo, el mensaje dice el envío y el total, y el pedido guarda ese monto; con rangos, el total sin envío y nada más', () => {
    const dice = (s: PedidoStore) => s.mensajeWhatsApp().replace(/\u00a0/g, ' ');
    for (const [fijo, distrito] of [[true, 'Lince'], [false, 'Lince'], [true, 'Ancón']] as const) {
      const { s } = armar(() => of(orden({ totalPen: 64, beautyItems: [renglon(1, 64)] })), { perfumes: 0, belleza: 1 }); precioFijo(fijo);
      s.entrega.set('LIMA'); s.distrito.set(distrito); s.confirmar();
      const p = s.pedido()!, va = fijo && distrito === 'Lince';
      expect([fijo, distrito, dice(s).includes('*Envío:* S/ 15'), dice(s).includes('*Total con envío:* S/ 79'), p.envio]).toEqual([fijo, distrito, va, va, va ? { monto: 15 } : undefined]);
      TestBed.resetTestingModule();
    }
  });
  it('un pedido hecho con la lista vieja de agencias se sigue viendo igual; para el próximo, si su agencia ya no está, se vuelve a elegir', () => {
    const { s } = armar(() => of(orden({ totalPen: 459, beautyItems: [renglon(6, 59)] })));
    s.entrega.set('SHALOM'); s.recibeDni.set('45678912'); s.agencia.set({ nombre: 'Huaraz', direccion: 'Una dirección de antes', departamento: 'Ancash' }); s.departamento.set('Ancash');
    s.confirmar();
    const v = recargar();
    expect([v.fase(), v.mensajeWhatsApp().includes('Destino: Ancash - Huaraz'), v.agencia(), v.departamento()]).toEqual(['listo', true, null, 'Ancash']);
    TestBed.inject(BolsaBellezaService).fijar(TOCOBO, 1);
    const w = recargar(); w.recibeDni.set('45678912');
    expect([w.entrega(), w.revisar()]).toEqual(['SHALOM', 'Elige tu agencia Shalom, o toca «No veo mi agencia».']);
  });
  it('lo guardado dañado no rompe la página', () => {
    localStorage.setItem('nurevia_pedido_v1', '{"quedan":0,"pedido":{"codigo":"AS-1","lineas":3}}');
    localStorage.setItem('nurevia_datos_v1', '[1]'); localStorage.setItem('nurevia_intento_v1', '"x"');
    const s = recargar();
    expect([s.fase(), s.nombre()]).toEqual(['bolsa', '']);
  });
});

describe('AvisosPerfumesService', () => {
  it('da las promociones como datos, sin las agotadas, y no abre nada', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { s } = abrir(AvisosPerfumesService, {
      promos: [pack(1, [1, 2]), pack(2, [1], 0)], consolidado: { announcement: signal(null), state: signal(null) },
      api: { getPublicConfig: () => of({ yapeNumber: '', exchangeRate: 3.5, minOrderUsd: 0, promos: [{ title: 'Ofertas', subtitle: 'Hoy', linkType: 'brand', linkValue: 'Lattafa' }] } as never) as never },
    });
    s.cargar(); vi.advanceTimersByTime(5000);
    expect(s.promociones().map((p) => [p.clave, p.tipo, p.titulo, p.detalle, p.accion, p.enlace.ruta])).toEqual([
      ['pack:1', 'pack', 'Pack 1', 'Pack de 2 perfumes, S/ 200', 'Ver el pack', ['/promocion', 1]],
      ['banner:1', 'banner', 'Ofertas', 'Hoy', 'Ver promoción', ['/catalogo']],
    ]);
    expect([s.consolidado(), document.querySelector('dialog'), sessionStorage.length]).toEqual([null, null, 0]);
  });
  it('consolidado: cierre con fecha, plazo ampliado y apertura', () => {
    const modo = signal<'closes' | 'opens' | null>('closes');
    const estado = signal({ title: 'Enero', description: null, extended: false });
    const { s } = abrir(AvisosPerfumesService, { consolidado: { announcement: modo, state: estado as never, remainingMs: signal(5000), remainingToOpenMs: signal(9000), imageUrl: () => null } });
    expect(s.consolidado()).toEqual({ tipo: 'cierra', titulo: 'El pedido de perfumes cierra en', faltaMs: 5000, nombre: 'Enero', descripcion: '', imagen: '' });
    estado.update((e) => ({ ...e, extended: true }));
    expect(s.consolidado()!.titulo).toContain('Ampliamos el plazo');
    modo.set('opens');
    expect(s.consolidado()).toMatchObject({ tipo: 'abre', faltaMs: 9000 });
    modo.set(null);
    expect(s.consolidado()).toBeNull();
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
    for (const [status, texto, existe] of [[404, 'No encontramos un pedido con ese código y ese celular.', true], [500, 'No encontramos un pedido con ese código y ese celular.', true], [429, 'Demasiados intentos', false],
      [0, 'Revisa tu conexión', false], [503, 'Intenta otra vez en un momento', false]] as const) {
      TestBed.resetTestingModule();
      const { s } = abrir(EditarPedidoStore, { api: { getOrderByCode: () => throwError(() => new HttpErrorResponse({ status })) } });
      s.codigo.set('AS-9999'); s.celular.set('987654321'); s.buscar();
      expect(s.error(), String(status)).toContain(texto);
      expect(s.error().includes('conexión')).toBe(status === 0);
      expect([s.noExiste(), s.cargando()]).toEqual([existe, false]);
    }
  });
  it('manda el celular y acepta el pedido que el servidor ya comprobó', () => {
    const vistos: string[][] = [];
    const s = entrar({ api: { getOrderByCode: (...a) => { vistos.push(a); return of({ ...mio, clientPhone: undefined } as unknown as Order); } } });
    expect([vistos, s.paso()]).toEqual([[['AS-0012', '987654321']], 'editar']);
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
  it('la belleza del pedido suma al total y no viaja en la edición', () => {
    let cuerpo: OrderRequest | null = null;
    const beautyItems = [{ id: 1, slug: 'x', productName: 'Tocobo', quantity: 2, unitPricePen: 64, subtotalPen: 128 }];
    const s = entrar({ api: { getOrderByCode: () => of({ ...mio, beautyItems } as Order), editOrderByClient: (o) => { cuerpo = o; return of(mio); } } });
    expect([s.total(), s.separacion(), s.resto()]).toEqual([398, 60, 338]);
    s.cambiarCantidad(0, 1); s.guardar();
    expect(cuerpo).not.toHaveProperty('beautyItems');
  });
  it('sin perfumes: vale si queda un pack o belleza, como en el servidor', () => {
    const editar = vi.fn((_: OrderRequest) => of(orden()));
    const abre = (x: Partial<Order>) => { const { s } = abrir(EditarPedidoStore, { api: { getOrderByCode: () => of(orden({ channel: 'STOCK', items: [], promos: [], ...x })), editOrderByClient: editar } }); s.codigo.set('AS-0050'); s.celular.set('987654321'); s.buscar(); return s; };
    const solo = { id: 1, promotionId: 3, promoName: 'Pack 3', unitPricePen: 200, quantity: 1, subtotalPen: 200, profitPen: 0 };
    expect(abre({ promos: [solo] }).vacio()).toBe(false); TestBed.resetTestingModule();
    const s = abre({}); s.guardar(); expect([s.vacio(), s.error(), editar.mock.calls.length]).toEqual([true, 'El pedido debe tener al menos un producto.', 0]);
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
