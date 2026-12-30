import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { CartService } from '../../../services/cart.service';
import { SHALOM_AGENCIES } from '../../../data/shalom-agencies';
import { Order } from '../../../models/api.models';
import { BolsaBellezaService } from '../../nucleo/bolsa-belleza.service';
import { PedidoStore } from '../../nucleo/pedido.store';
import { Montaje, montar, pack, perfume } from '../../nucleo/pruebas.ayuda';
import { MayoristaComponent } from '../mayorista/mayorista.component';
import { MiPedidoComponent } from '../mi-pedido/mi-pedido.component';
import { CarritoComponent } from './carrito.component';

const SOL = 'tocobo-cica-cooling-sun-stick';
const orden = { orderCode: 'AS-0050', totalPen: 210, remainingPen: 0, items: [], clientName: 'Ana', clientPhone: '987654321' } as unknown as Order;

/** Botones que cierran el pedido y se pueden tocar. La barra de celular está apagada (`inert`) si el principal se ve. */
const CIERRES = ['Continuar', 'Confirmar pedido', 'Enviar por WhatsApp'];
describe('compra: bolsa, para negocios y mi pedido', () => {
  let f: ComponentFixture<unknown>, el: HTMLElement, abrir: ReturnType<typeof vi.fn>;
  const pintar = async () => { f.detectChanges(); await f.whenStable(); await new Promise((r) => setTimeout(r)); f.detectChanges(); };
  const texto = () => el.textContent!.replace(/\s+/g, ' ');
  const boton = (t: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => !b.closest('[inert]') && (b.textContent!.trim().startsWith(t) || b.getAttribute('aria-label')?.startsWith(t)))!;
  const tocar = async (t: string) => { boton(t).click(); await pintar(); };
  const cierres = () => [...el.querySelectorAll('button')].filter((b) => !b.closest('[inert]') && CIERRES.includes(b.textContent!.trim())).map((b) => b.textContent!.trim());
  async function montarPagina(c: Type<unknown>, preparar: (b: BolsaBellezaService, cart: CartService) => void = () => {}, m: Montaje = {}) {
    abrir = vi.fn(); vi.stubGlobal('open', abrir); vi.stubGlobal('scrollTo', () => {});
    montar({ stock: { 1: 5, 2: 5 }, productos: of([perfume(1), perfume(2)]), ...m });
    preparar(TestBed.inject(BolsaBellezaService), TestBed.inject(CartService));
    f = TestBed.createComponent(c); el = f.nativeElement; document.body.append(el);
    await pintar();
  }
  afterEach(() => { vi.unstubAllGlobals(); f.destroy(); el.remove(); TestBed.resetTestingModule(); });

  /** De la bolsa a los datos, con nombre y celular puestos. */
  const aDatos = async () => {
    await tocar('Continuar');
    const s = f.debugElement.injector.get(PedidoStore);
    s.nombre.set('Ana'); s.celular.set('987654321'); s.distrito.set('Lince'); await pintar();
    return s;
  };
  const enviarForm = async (veces = 1) => { for (let i = 0; i < veces; i++) el.querySelector('form')!.dispatchEvent(new Event('submit')); await pintar(); };

  it('solo belleza: datos, un solo registro aunque se toque dos veces, código, pago y WhatsApp', async () => {
    const respuesta = new Subject<Order>(), crear = vi.fn((_: unknown): Observable<Order> => respuesta);
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 2), { api: { createOrder: crear } });
    expect([cierres(), texto().includes('Total sin envíoS/ 128'), texto().includes('¿A dónde te lo enviamos?'), texto().includes('Pago: Yape, Plin, transferencia, tarjeta y los demás medios de pago')]).toEqual([['Continuar'], true, true, true]);
    await aDatos();
    expect([cierres(), texto().includes('Separación')]).toEqual([['Confirmar pedido'], false]);
    await enviarForm(2);
    expect([crear.mock.calls.length, boton('Registrando').disabled]).toEqual([1, true]);
    expect(crear.mock.calls[0][0]).toMatchObject({ beautyItems: [{ slug: SOL, quantity: 2 }], items: [], deliveryMethod: 'LIMA', shippingAddress: 'Lince' });
    respuesta.next({ ...orden, totalPen: 128, beautyItems: [{ id: 1, slug: SOL, productName: 'Tocobo Cica Cooling Sun Stick', unitPricePen: 64, quantity: 2, subtotalPen: 128 }] } as unknown as Order); await pintar();
    for (const t of ['Pedido registrado', 'AS-0050', 'Total sin envíoS/ 128', 'Cómo pagar', 'Distrito: Lince. En Lima, por inDrive']) expect(texto()).toContain(t);
    expect([texto().includes('encargo'), !!el.querySelector('.yape'), TestBed.inject(BolsaBellezaService).vacia()]).toEqual([false, false, true]);
    await tocar('Enviar por WhatsApp');
    expect([decodeURIComponent(abrir.mock.calls[0][0]).includes('AS-0050'), cierres(), !!boton('Abrir WhatsApp otra vez')]).toEqual([true, [], true]);
  });
  it('el destino elegido en la bolsa da el total aproximado y llega puesto a «Tus datos»', async () => {
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 2));
    const sel = el.querySelector<HTMLSelectElement>('n-destino select')!;
    sel.value = 'Lince'; sel.dispatchEvent(new Event('change')); await pintar();
    expect(texto()).toContain('Total de tu bolsa con envío: aprox. S/ 138 a S/ 143');
    // El envío y el pago se leen antes del botón que pide los datos; WhatsApp y las redes, después.
    const orden = [...el.querySelectorAll('n-destino, .pago, n-vende, [data-principal], n-redes')].map((x) => x.tagName + (x.className === 'pago' ? '.pago' : ''));
    expect(orden).toEqual(['N-DESTINO', 'P.pago', 'N-VENDE', 'BUTTON', 'N-REDES']);
    expect([...el.querySelectorAll<HTMLAnchorElement>('n-redes a')].map((a) => new URL(a.href).host)).toEqual(['wa.me', 'www.instagram.com', 'www.tiktok.com']);
    await tocar('Continuar');
    // Al inicio de «Tus datos», antes del primer campo, y una sola vez.
    const aviso = el.querySelector('n-sin-cobro')!;
    expect([texto().split('Confirmar no te cobra.').length - 1, !!(aviso.compareDocumentPosition(el.querySelector('input')!) & 4), texto().includes('te lo cambiamos o te devolvemos el dinero')]).toEqual([1, true, true]);
    expect([texto().includes('Llega en1 a 2 días desde el pago'), texto().includes('RUC 10778522107')]).toEqual([true, true]);
    expect([el.querySelector<HTMLInputElement>('input[name=distrito]')!.value, texto().includes('Total aprox. con envíoS/ 138 a S/ 143')]).toEqual(['Lince', true]);
  });
  it('en Lima falta el distrito: lo dice, lleva ahí el foco y sugiere; en provincia no se pide', async () => {
    const crear = vi.fn((_: unknown) => new Subject<Order>());
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), { api: { createOrder: crear } });
    const s = await aDatos(); s.distrito.set(''); await pintar();
    await enviarForm();
    const i = el.querySelector<HTMLInputElement>('input[name=distrito]')!;
    expect([crear.mock.calls.length, texto().includes('Escribe tu distrito.'), document.activeElement === i, el.querySelectorAll('datalist option').length]).toEqual([0, true, true, 50]);
    s.entrega.set('SHALOM'); await pintar();
    expect(el.querySelector('input[name=distrito]')).toBeNull();
  });
  it('la tienda no responde: lo dice, deja reintentar y salir por WhatsApp sin código', async () => {
    const crear = vi.fn(() => throwError(() => ({ status: 503 })));
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), { api: { createOrder: crear } });
    await aDatos(); await enviarForm();
    expect([texto().includes('No pudimos registrar tu pedido'), !!boton('Intentar otra vez')]).toEqual([true, true]);
    await tocar('Enviar por WhatsApp');
    expect([abrir.mock.calls.length, /AS-\d/.test(decodeURIComponent(abrir.mock.calls[0][0])), texto().includes('¿Ya enviaste el mensaje?')]).toEqual([1, false, true]);
    await tocar('Sí, ya lo envié');
    expect([texto().includes('Pedido enviado'), TestBed.inject(BolsaBellezaService).vacia()]).toEqual([true, true]);
  });
  it('provincia: se busca la agencia, y quien compra es quien recibe salvo que diga otra cosa', async () => {
    const crear = vi.fn((_: unknown) => new Subject<Order>());
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), { api: { createOrder: crear } });
    const s = await aDatos();
    s.entrega.set('SHALOM'); s.recibeDni.set('12345678'); await pintar();
    await enviarForm();
    expect([crear.mock.calls.length, texto().includes('Selecciona una agencia')]).toEqual([0, true]);
    const busca = el.querySelector<HTMLInputElement>('n-agencia-shalom input')!;
    busca.value = 'huaraz'; busca.dispatchEvent(new Event('input')); await pintar();
    el.querySelector<HTMLButtonElement>('.agencias button')!.click(); await pintar();
    await enviarForm();
    expect(crear.mock.calls[0][0]).toMatchObject({ deliveryMethod: 'SHALOM', shippingAgency: 'Huaraz', shippingDepartment: 'Ancash', shippingName: 'Ana', shippingPhone: '987654321', shippingDni: '12345678' });
  });
  it('cambiar quién recibe vacía su DNI, nombre y celular, en los dos sentidos y aunque se vuelva a la bolsa', async () => {
    const crear = vi.fn((_: unknown) => new Subject<Order>());
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), { api: { createOrder: crear } });
    const s = await aDatos();
    s.entrega.set('SHALOM'); s.agencia.set(SHALOM_AGENCIES[0]); await pintar();
    const campo = (t: string) => [...el.querySelectorAll('.shalom label.campo')].find((l) => l.querySelector('span')!.textContent === t)?.querySelector('input');
    const escribir = async (t: string, v: string) => { const i = campo(t)!; i.value = v; i.dispatchEvent(new Event('input')); await pintar(); };
    const otro = async () => { el.querySelector<HTMLInputElement>('.shalom input[type=checkbox]')!.click(); await pintar(); };
    await escribir('Tu DNI', '11111111');
    await otro();
    expect([campo('Tu DNI'), campo('DNI de quien recibe')?.value, campo('Nombre de quien recibe')?.value, campo('Celular de quien recibe')?.value]).toEqual([undefined, '', '', '']);
    await enviarForm();
    expect([crear.mock.calls.length, texto().includes('DNI de quien recibe el envío')]).toEqual([0, true]);
    await escribir('DNI de quien recibe', '22222222');
    await enviarForm(); // sin su nombre no sale a nombre de quien compra
    expect([crear.mock.calls.length, texto().includes('Escribe el nombre y el celular de quien recibe')]).toEqual([0, true]);
    await tocar('Volver a mi bolsa'); await tocar('Continuar');
    expect([campo('Tu DNI'), campo('DNI de quien recibe')?.value]).toEqual([undefined, '22222222']);
    await escribir('Nombre de quien recibe', 'Luz'); await escribir('Celular de quien recibe', '999888777');
    await otro();
    expect([campo('Tu DNI')?.value, campo('Nombre de quien recibe'), s.recibeNombre(), s.recibeCelular()]).toEqual(['', undefined, '', '']);
    await escribir('Tu DNI', '11111111');
    await enviarForm();
    expect(crear.mock.calls[0][0]).toMatchObject({ shippingDni: '11111111', shippingName: 'Ana', shippingPhone: '987654321' });
  });
  it('«−» en 1 y «Quitar» se deshacen, también con la bolsa vacía', async () => {
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1));
    const b = TestBed.inject(BolsaBellezaService);
    await tocar('Quitar');
    expect([b.vacia(), texto().includes('Quitaste Cica Cooling Sun Stick.'), texto().includes('Tu bolsa está vacía')]).toEqual([true, true, true]);
    await tocar('Deshacer');
    expect([b.cantidadDe(SOL), texto().includes('Quitaste')]).toEqual([1, false]);
  });
  it('avance con los dos totales y ahorro real', async () => {
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 5));
    expect(texto()).toContain('Con 1 más, todo baja al precio de 6.');
    await tocar('Agregar 1');
    for (const t of ['Al precio de 1 a 5S/ 384', 'Ahorras-S/ 30', 'Total sin envíoS/ 354']) expect(texto()).toContain(t);
  });
  it('perfumes y packs: quitar y deshacer respeta canal, precio y cantidad', async () => {
    await montarPagina(CarritoComponent, (_, c) => { c.addItem(perfume(1), 2, 'STOCK', 105); c.addPromo(pack(7, [1, 2]), 1); });
    const c = TestBed.inject(CartService);
    await tocar('Quitar');
    expect(c.cartItems().length).toBe(0);
    await tocar('Deshacer');
    expect(c.cartItems().map((i) => [i.product.id, i.quantity, i.unitPricePen])).toEqual([[1, 2, 105]]);
    boton('Quitar Pack 7').click(); await pintar();
    expect(c.promoItems().length).toBe(0);
    await tocar('Deshacer');
    expect([c.promoItems().length, c.catalogType()]).toEqual([1, 'STOCK']);
  });
  it('encargo sin el mínimo: se pide solo la belleza y los perfumes se quedan', async () => {
    await montarPagina(CarritoComponent, (b, c) => { b.fijar(SOL, 1); c.addItem(perfume(1), 2, 'CONSOLIDADO', 90); });
    for (const t of ['para el mínimo por encargo', 'los perfumes se quedan en tu bolsa', 'Total sin envíoS/ 64']) expect(texto()).toContain(t);
    expect([cierres(), boton('Continuar').disabled, texto().includes('Separación')]).toEqual([['Continuar'], false, false]);
  });
  it('solo perfumes por encargo sin el mínimo: no se puede y dice por qué', async () => {
    await montarPagina(CarritoComponent, (_, c) => { c.addItem(perfume(1), 2, 'CONSOLIDADO', 90); });
    expect([boton('Continuar').disabled, texto().includes('Te falta 1 unidad para el mínimo por encargo.')]).toEqual([true, true]);
  });
  it('belleza y perfumes: un solo pedido y un solo mensaje', async () => {
    const crear = vi.fn((_: unknown): Observable<Order> => of({ ...orden, totalPen: 338, beautyItems: [{ id: 1, slug: SOL, productName: 'Tocobo Cica Cooling Sun Stick', unitPricePen: 64, quantity: 2, subtotalPen: 128 }] } as unknown as Order));
    await montarPagina(CarritoComponent, (b, c) => { b.fijar(SOL, 2); c.addItem(perfume(1), 2, 'STOCK', 105); }, { api: { createOrder: crear } });
    await aDatos(); await enviarForm();
    expect([crear.mock.calls.length, texto().includes('Total sin envíoS/ 338'), cierres()]).toEqual([1, true, ['Enviar por WhatsApp']]);
    expect(crear.mock.calls[0][0]).toMatchObject({ beautyItems: [{ slug: SOL, quantity: 2 }], items: [{ productId: 1, quantity: 2 }] });
    expect([TestBed.inject(BolsaBellezaService).vacia(), TestBed.inject(CartService).isEmpty()]).toEqual([true, true]);
  });
  it('para negocios: 19 productos, tres precios, misma bolsa y columna vigente', async () => {
    await montarPagina(MayoristaComponent);
    const b = TestBed.inject(BolsaBellezaService);
    expect([el.querySelectorAll('.lista li').length, el.querySelectorAll('.lista n-cantidad').length, el.querySelectorAll('dl .vigente').length]).toEqual([19, 18, 0]);
    expect(el.querySelector('details')!.open).toBe(false);
    await tocar('Una unidad más de Cica Cooling');
    expect([b.cantidadDe(SOL), el.querySelector('dl .vigente dt')!.textContent]).toEqual([1, '1 a 5']);
    b.fijar(SOL, 6); await pintar();
    expect([el.querySelector('dl .vigente dt')!.textContent, el.querySelector('n-barra-compra')!.textContent!.includes('Ahorras S/ 30')]).toEqual(['Desde 6', true]);
    expect(el.querySelector('n-barra-compra a')!.getAttribute('href')).toBe('/cart');
  });
  it('mi pedido: repite el último pedido con los precios de hoy', async () => {
    await montarPagina(MiPedidoComponent, (b) => { b.fijar(SOL, 2); b.anotarEnvio(); b.confirmarEnvio(); });
    const b = TestBed.inject(BolsaBellezaService), ir = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    expect([b.vacia(), texto().includes('Tu último pedido de belleza'), texto().includes('S/ 128')]).toEqual([true, true, true]);
    await tocar('Repetir pedido');
    expect([b.cantidadDe(SOL), ir.mock.calls[0][0]]).toEqual([2, '/cart']);
  });
});
