import { EnvioService } from '../../nucleo/envio.service';
import { Type, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavigationSkipped, Router } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { CartService } from '../../../services/cart.service';
import { SHALOM_AGENCIES } from '../../../data/shalom-agencies';
import { Order } from '../../../models/api.models';
import { BolsaBellezaService } from '../../nucleo/bolsa-belleza.service';
import { BorradorPedidoService } from '../../nucleo/borrador-pedido.service';
import { RegaloService } from '../../nucleo/regalo.service';
import { EditarPedidoStore } from '../../nucleo/editar-pedido.store';
import { PedidoStore } from '../../nucleo/pedido.store';
import { Montaje, montar, pack, perfume } from '../../nucleo/pruebas.ayuda';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { AyudaComponent } from '../ayuda/ayuda.component';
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

  it('«Continuar» va justo después del destino; el compañero y las sugerencias, después', async () => {
    const orden = () => [...el.querySelectorAll('n-destino, [data-principal], n-companero, n-compromisos')].map((x) => x.tagName);
    for (const destino of ['', 'Lince']) {
      await montarPagina(CarritoComponent, (b, cart) => { b.fijar(SOL, 1); cart.addItem(perfume(1), 1, 'STOCK', 105); });
      TestBed.inject(EnvioService).elegir(destino); await pintar();
      expect(orden()).toEqual(['N-DESTINO', 'BUTTON', 'N-COMPANERO', 'N-COMPROMISOS']);
      expect(el.querySelector('n-barra-compra')!.hasAttribute('data-siempre')).toBe(true);
      if (destino) break;
      f.destroy(); el.remove(); TestBed.resetTestingModule();
    }
  });
  it('bolsa vacía: debajo del botón, los 4 primeros de la portada', async () => {
    await montarPagina(CarritoComponent);
    const van = TestBed.inject(CatalogoService).dePortada().slice(0, 4).map((v) => v.nombreCorto);
    expect([van.length, el.querySelectorAll('n-primeros n-tarjeta').length]).toEqual([4, 4]);
    for (const x of van) expect(el.querySelector('n-primeros')!.textContent).toContain(x);
  });
  it('para negocios: la barra cuenta lo escrito sin tener que salir del campo, y sin pasar por el 1 de 12', async () => {
    await montarPagina(MayoristaComponent, (b) => b.fijar(SOL, 3));
    vi.useFakeTimers();
    try {
      const b = TestBed.inject(BolsaBellezaService), campos = [...el.querySelectorAll<HTMLInputElement>('.lista input')], campo = campos.find((x) => x.value === '3')!, fijar = vi.spyOn(b, 'fijar');
      const teclea = (v: string, ms: number) => { campo.value = v; campo.dispatchEvent(new Event('input')); vi.advanceTimersByTime(ms); f.detectChanges(); };
      const barra = () => el.querySelector('n-barra-compra')!.textContent!.replace(/\s+/g, ' ');
      teclea('6', 200); expect(barra()).toContain('3 unidades');
      teclea('6', 460); expect([barra().includes('6 unidades'), campo.value]).toEqual([true, '6']);
      teclea('1', 200); teclea('12', 460); expect([barra().includes('12 unidades'), fijar.mock.calls.map((c) => c[1])]).toEqual([true, [6, 12]]);
      // Borrar o escribir 0 no quita nada hasta salir del campo.
      teclea('', 460); teclea('0', 460); expect(b.cantidadDe(SOL)).toBe(12);
      campo.dispatchEvent(new Event('change')); f.detectChanges(); expect(b.cantidadDe(SOL)).toBe(0);
      // Escribir y salir enseguida lo cuenta una sola vez.
      fijar.mockClear(); teclea('7', 100); campo.dispatchEvent(new Event('change')); vi.advanceTimersByTime(600); expect([b.cantidadDe(SOL), fijar.mock.calls.length]).toEqual([7, 1]);
    } finally { vi.useRealTimers(); }
  });
  it('la barra de abajo suma el envío cuando ya hay destino', async () => {
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1));
    const barra = () => el.querySelector('n-barra-compra')!.textContent!.replace(/\s+/g, ' ');
    expect(barra()).toContain('S/ 64 1 unidad, sin envío');
    TestBed.inject(EnvioService).elegir('Lince'); await pintar();
    expect(barra()).toContain('S/ 79 1 unidad, con envío');
  });

  it('solo belleza: datos, un solo registro aunque se toque dos veces, código, pago y WhatsApp', async () => {
    const respuesta = new Subject<Order>(), crear = vi.fn((_: unknown): Observable<Order> => respuesta);
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 2), { api: { createOrder: crear } });
    expect([cierres(), texto().includes('Total sin envíoS/ 128'), texto().includes('¿A dónde te lo enviamos?'), texto().includes('En Lima pagas al recibir')]).toEqual([['Continuar'], true, true, true]);
    await aDatos();
    expect([cierres(), texto().includes('Separación')]).toEqual([['Confirmar pedido'], false]);
    await enviarForm(2);
    expect([crear.mock.calls.length, boton('Registrando').disabled]).toEqual([1, true]);
    expect(crear.mock.calls[0][0]).toMatchObject({ beautyItems: [{ slug: SOL, quantity: 2 }], items: [], deliveryMethod: 'LIMA', shippingAddress: 'Lince' });
    respuesta.next({ ...orden, totalPen: 128, beautyItems: [{ id: 1, slug: SOL, productName: 'Tocobo Cica Cooling Sun Stick', unitPricePen: 64, quantity: 2, subtotalPen: 128 }] } as unknown as Order); await pintar();
    for (const t of ['Pedido registrado', 'AS-0050', 'Total sin envíoS/ 128', 'Pagas al recibir', 'S/ 143 (con envío)', 'Envío a LinceS/ 15Total con envíoS/ 143', 'Distrito: Lince. En Lima, por inDrive']) expect(texto()).toContain(t);
    expect([texto().includes('encargo'), !!el.querySelector('.yape'), TestBed.inject(BolsaBellezaService).vacia()]).toEqual([false, false, true]);
    await tocar('Enviar por WhatsApp');
    expect([decodeURIComponent(abrir.mock.calls[0][0]).includes('AS-0050'), cierres(), !!boton('Abrir WhatsApp otra vez')]).toEqual([true, [], true]);
  });
  it('el destino elegido en la bolsa da el total aproximado y llega puesto a «Tus datos»', async () => {
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 2));
    const sel = el.querySelector<HTMLSelectElement>('n-destino select')!;
    sel.value = 'Lince'; sel.dispatchEvent(new Event('change')); await pintar();
    expect(texto()).toContain('Total con envíoS/ 143');
    // El envío y el total van antes del botón; justo después, cuándo se paga, que es original y qué pasa si llega mal.
    const orden = [...el.querySelectorAll('n-destino, [data-principal], n-medios-pago, n-compromisos, n-envio-y-pago, n-redes')].map((x) => x.tagName);
    expect(orden).toEqual(['N-DESTINO', 'BUTTON', 'N-MEDIOS-PAGO', 'N-COMPROMISOS', 'N-ENVIO-Y-PAGO', 'N-REDES']);
    expect(texto()).not.toContain('Yan Fily'); // En la bolsa asustaba: va en «Tus datos» y en el pie, siempre junto al RUC.
    expect([...el.querySelectorAll<HTMLAnchorElement>('n-redes a')].map((a) => new URL(a.href).host)).toEqual(['wa.me', 'www.instagram.com', 'www.tiktok.com']);
    await tocar('Continuar');
    // Pegado al botón: el total con envío y, una sola vez, que confirmar no cobra y cómo se paga después.
    const cerca = [...el.querySelectorAll('.resumen .con-envio, .resumen .cobro, .resumen [type=submit]')].map((x) => x.className.split(' ')[0]);
    expect([cerca.slice(0, 2), el.querySelector('.cobro')!.textContent]).toEqual([['total', 'cobro'], 'Confirmar no te cobra. Coordinamos la entrega por WhatsApp y pagas al recibir.']);
    expect([texto().split('Confirmar no te cobra.').length - 1, texto().includes('te lo cambiamos o te devolvemos el dinero'), texto().includes('No pedimos DNI'), !!el.querySelector('input[name=dni]'), texto().includes('Quién recibe')]).toEqual([1, true, true, false, false]);
    expect([texto().includes('Llega en1 a 2 días'), texto().includes('RUC 10778522107')]).toEqual([true, true]);
    expect([el.querySelector<HTMLSelectElement>('select[name=destino]')!.value, texto().includes('Envío a LinceS/ 15Total con envíoS/ 143')]).toEqual(['Lince', true]);
  });
  it('Lima: elige pagar al recibir o antes, y la confirmación y el mensaje lo dicen; con envío gratis el total ya es el final', async () => {
    const crear = vi.fn((_: unknown): Observable<Order> => of({ ...orden, totalPen: 192, payOnDelivery: true, freeShipping: true, beautyItems: [{ id: 1, slug: SOL, productName: 'x', unitPricePen: 64, quantity: 3, subtotalPen: 192 }] } as unknown as Order));
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 3), { api: { createOrder: crear } });
    await aDatos();
    const radios = () => [...el.querySelectorAll<HTMLInputElement>('input[name=pago]')];
    expect([radios().map((r) => [r.value, r.checked]), texto().includes('Total con envíoS/ 192'), texto().includes('Envío a LinceGratis')]).toEqual([[['recibir', true], ['antes', false]], true, true]);
    radios()[1].click(); await pintar();
    expect(el.querySelector('.cobro')!.textContent).toContain('pagas antes del envío');
    f.debugElement.injector.get(PedidoStore).distrito.set('Ancón'); await pintar();
    expect([radios().length, texto().includes('En ese distrito se paga antes del envío.')]).toEqual([0, true]);
    f.debugElement.injector.get(PedidoStore).distrito.set('Lince'); await pintar();
    radios()[0].click(); await pintar(); await enviarForm();
    expect(crear.mock.calls[0][0]).toMatchObject({ payOnDelivery: true });
    for (const t of ['Pagas S/ 192 (envío gratis) cuando te entregamos el pedido, con Yape, Plin o transferencia. No tienes que adelantar nada.', 'El Yape y el Plin salen a nombre de Yan Fily Baca Torres, dueño de Nurevia, RUC 10778522107.', 'Envío a Lince: gratis.', 'para coordinar la entrega.']) expect(texto()).toContain(t);
    expect(texto()).not.toContain('Cómo pagar');
    await tocar('Enviar por WhatsApp');
    expect(decodeURIComponent(abrir.mock.calls[0][0])).toContain('*Envío:* gratis\n*Pago:* al recibir\n\nQuiero coordinar la entrega. Gracias.');
  });
  it('provincia: «Pucallpa» encuentra sus agencias, y sin agencia en la lista el pedido sale igual, por coordinar', async () => {
    const crear = vi.fn((_: unknown): Observable<Order> => of({ ...orden, totalPen: 64, beautyItems: [{ id: 1, slug: SOL, productName: 'x', unitPricePen: 64, quantity: 1, subtotalPen: 64 }] } as unknown as Order));
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), { api: { createOrder: crear } });
    const s = await aDatos(); s.entrega.set('SHALOM'); s.recibeDni.set('12345678'); await pintar();
    const busca = async (t: string) => { const i = el.querySelector<HTMLInputElement>('input[name=agencia]')!; i.value = t; i.dispatchEvent(new Event('input')); await pintar(); };
    await busca('Pucallpa'); expect([texto().includes('7 agencias. Toca la tuya.'), texto().includes('Callería Av. Saenz Peña')]).toEqual([true, true]);
    await busca('Miraflores'); expect(texto()).toMatch(/Larcomar\s*Lima\. /);
    await busca('Xyzw'); expect(texto()).toContain('No vemos agencia en Xyzw en nuestra lista. Igual puedes pedir');
    await busca('Puquio'); expect(texto()).toContain('En Puquio no vemos agencia en nuestra lista. Estas son de Ayacucho:');
    await tocar('No veo mi agencia'); expect(el.querySelector<HTMLInputElement>('input[name=agencia-libre]')!.value).toBe('Puquio');
    await tocar('Usar'); expect(texto()).toContain('Puquio (agencia por coordinar)');
    await enviarForm(); await tocar('Enviar por WhatsApp');
    expect(crear.mock.calls[0][0]).toMatchObject({ deliveryMethod: 'SHALOM', shippingDepartment: 'Ayacucho', shippingAgency: 'Puquio (agencia por coordinar)', shippingAddress: 'Shalom Puquio (agencia por coordinar)' });
    expect(decodeURIComponent(abrir.mock.calls[0][0])).toContain('Destino: Ayacucho - Puquio (agencia por coordinar)');
  });
  describe('lo escrito en «Tus datos» dura la visita', () => {
    const DNI = '45678912', CERRADO: Montaje = { consolidado: { state: signal(null), announcement: signal(null) } as unknown as Montaje['consolidado'] }, guardado = () => JSON.stringify({ ...sessionStorage }) + JSON.stringify({ ...localStorage });
    const abrir2 = async (c: Type<unknown>) => { f.destroy(); el.remove(); f = TestBed.createComponent(c); el = f.nativeElement; document.body.append(el); await pintar(); };
    /** Otra carga de la página en la misma pestaña: la memoria se pierde, el almacenamiento queda. */
    const recargar = async (preparar: (b: BolsaBellezaService) => void) => {
      f.destroy(); el.remove(); const s = { ...sessionStorage }, l = { ...localStorage }; TestBed.resetTestingModule();
      montar({ stock: { 1: 5 }, productos: of([perfume(1)]) }); Object.assign(sessionStorage, s); Object.assign(localStorage, l); preparar(TestBed.inject(BolsaBellezaService));
      f = TestBed.createComponent(CarritoComponent); el = f.nativeElement; document.body.append(el); await pintar();
    };
    const llenar = async () => {
      const s = await aDatos(), a = SHALOM_AGENCIES.find((x) => x.departamento === 'Cusco')!;
      s.entrega.set('SHALOM'); await pintar(); s.elegirDepartamento('Cusco'); s.agencia.set(a); s.cambiarQuienRecibe(true);
      s.recibeNombre.set('Rosa'); s.recibeCelular.set('911222333'); s.recibeDni.set(DNI); s.sumarAPedido.set(true); s.codigoExistente.set('AS-0012'); await pintar();
      return a;
    };
    const lee = () => { const s = f.debugElement.injector.get(PedidoStore); return [s.fase(), s.nombre(), s.celular(), s.entrega(), s.agencia()?.nombre, s.recibeOtro(), s.recibeNombre(), s.recibeCelular(), s.recibeDni(), s.codigoExistente()]; };
    it('va a «Cómo comprar» y vuelve: sigue en «Tus datos», con todo, y el DNI nunca se escribe', async () => {
      await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), CERRADO);
      const a = await llenar(), todo = ['datos', 'Ana', '987654321', 'SHALOM', a.nombre, true, 'Rosa', '911222333', DNI, 'AS-0012'];
      expect(lee()).toEqual(todo);
      await abrir2(AyudaComponent); expect(el.querySelector('n-barra-compra a[href="/cart"]')!.textContent).toBe('Volver a tus datos');
      await abrir2(CarritoComponent); expect([lee(), el.querySelector('h1')!.textContent, el.querySelector<HTMLInputElement>('input[name=dni], .dos fieldset input[maxlength="12"]')!.value]).toEqual([todo, 'Tus datos', DNI]);
      expect([guardado().includes('Rosa'), guardado().includes(DNI)]).toEqual([true, false]);
    });
    it('recarga: vuelve todo menos el DNI', async () => {
      await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), CERRADO);
      const a = await llenar(); await recargar((b) => b.fijar(SOL, 1));
      expect(lee()).toEqual(['datos', 'Ana', '987654321', 'SHALOM', a.nombre, true, 'Rosa', '911222333', '', 'AS-0012']);
    });
    it('si cambió la bolsa, primero la ve; al continuar sale todo lleno. «Volver a la bolsa» también se respeta', async () => {
      await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), CERRADO);
      await llenar(); TestBed.inject(BolsaBellezaService).fijar(SOL, 2);
      await abrir2(AyudaComponent); expect(el.querySelector('n-barra-compra')).toBeNull();
      await abrir2(CarritoComponent); expect(lee()[0]).toBe('bolsa');
      await tocar('Continuar'); expect([lee()[0], lee()[1], lee()[8]]).toEqual(['datos', 'Ana', DNI]);
      f.debugElement.injector.get(PedidoStore).volverABolsa(); await pintar();
      await abrir2(CarritoComponent); expect([lee()[0], lee()[8]]).toEqual(['bolsa', DNI]);
    });
    it('manda el destino que cambió en otra página', async () => {
      await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), CERRADO);
      await llenar(); await abrir2(AyudaComponent); TestBed.inject(EnvioService).elegir('Lince');
      await abrir2(CarritoComponent); const s = f.debugElement.injector.get(PedidoStore);
      expect([s.fase(), s.entrega(), s.distrito(), s.nombre()]).toEqual(['datos', 'LIMA', 'Lince', 'Ana']);
    });
    it('con perfumes en stock también vuelve a «Tus datos»', async () => {
      await montarPagina(CarritoComponent, (b, c) => { b.fijar(SOL, 1); c.addItem(perfume(1), 1, 'STOCK', 105); });
      await aDatos(); await abrir2(CarritoComponent); expect(lee()[0]).toBe('datos');
    });
    it('al registrar se borra, y olvidar los datos también', async () => {
      const crear = vi.fn((_: unknown): Observable<Order> => of({ ...orden, totalPen: 64 } as unknown as Order));
      await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), { api: { createOrder: crear } });
      const s = await aDatos(); expect(sessionStorage.getItem('nurevia_borrador_v1')).toContain('Ana');
      await enviarForm(); await pintar();
      expect([s.fase(), sessionStorage.getItem('nurevia_borrador_v1'), TestBed.inject(BorradorPedidoService).borrador()]).toEqual(['listo', null, null]);
      s.terminar(); s.nombre.set('Eva'); await pintar(); expect(sessionStorage.getItem('nurevia_borrador_v1')).toContain('Eva');
      s.olvidarDatos(); await pintar(); expect([sessionStorage.getItem('nurevia_borrador_v1'), localStorage.getItem('nurevia_datos_v1')]).toEqual([null, null]);
    });
  });
  it('es un regalo: se paga antes salvo que lo cambie, y el mensaje lo dice', async () => {
    const crear = vi.fn((_: unknown): Observable<Order> => of({ ...orden, totalPen: 64, beautyItems: [{ id: 1, slug: SOL, productName: 'x', unitPricePen: 64, quantity: 1, subtotalPen: 64 }] } as unknown as Order));
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), { api: { createOrder: crear } });
    await aDatos();
    el.querySelector<HTMLInputElement>('input[name=regalo]')!.click(); await pintar();
    expect([[...el.querySelectorAll<HTMLInputElement>('input[name=pago]')].map((r) => r.checked), texto().includes('para no cobrarle a quien lo recibe')]).toEqual([[false, true], true]);
    await enviarForm(); await tocar('Enviar por WhatsApp');
    expect([crear.mock.calls[0][0], TestBed.inject(RegaloService).es()]).toEqual([expect.objectContaining({ payOnDelivery: false }), false]);
    expect(decodeURIComponent(abrir.mock.calls[0][0])).toContain('*Pago:* antes del envío\n*Es un regalo:* lo recibe otra persona');
  });
  it('por encargo y belleza: al recibir, solo la belleza; los perfumes se separan', async () => {
    const crear = vi.fn((_: unknown): Observable<Order> => of({ ...orden, channel: 'CONSOLIDADO', totalPen: 334, depositAmountPen: 60, remainingPen: 274, payOnDelivery: true, beautyItems: [{ id: 1, slug: SOL, productName: 'x', unitPricePen: 64, quantity: 1, subtotalPen: 64 }] } as unknown as Order));
    await montarPagina(CarritoComponent, (b, c) => { b.fijar(SOL, 1); c.addItem(perfume(1), 3, 'CONSOLIDADO', 90); }, { api: { createOrder: crear } });
    expect(texto()).toContain('En Lima, la belleza y su envío al recibir. Los perfumes por encargo y todo lo de provincia, antes');
    await aDatos(); expect(texto()).toContain('Los perfumes por encargo se separan antes.');
    await enviarForm();
    for (const t of ['La belleza y su envío se pagan al recibir: S/ 79 (con envío).', 'Cómo pagar']) expect(texto()).toContain(t);
    await tocar('Enviar por WhatsApp');
    expect(decodeURIComponent(abrir.mock.calls[0][0])).toContain('*Pago:* belleza y su envío al recibir; perfumes por encargo, antes');
  });
  it('«Tus datos» dice qué es obligatorio, y es lo que valida: todo lo que se escribe o elige, ninguna casilla', async () => {
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1));
    await tocar('Continuar');
    const s = f.debugElement.injector.get(PedidoStore);
    expect(texto()).toContain('Todos los campos son obligatorios.');
    const mal = () => [...el.querySelectorAll<HTMLInputElement>('n-datos-pedido :is(input, select)')].filter((x) => x.required !== (x.type !== 'checkbox' && x.type !== 'radio')).map((x) => x.name || x.type);
    expect(mal()).toEqual([]);
    TestBed.inject(EnvioService).elegir('provincia'); s.sumarAPedido.set(true); await pintar();
    s.cambiarQuienRecibe(true); await pintar(); expect(mal()).toEqual([]);
    s.sumarAPedido.set(false); s.cambiarQuienRecibe(false); await pintar();
    expect(s.revisar()).toContain('nombre'); s.nombre.set('Ana'); expect(s.revisar()).toContain('WhatsApp'); s.celular.set('987654321');
    expect(s.revisar()).toContain('agencia'); s.elegirDepartamento('Cusco'); s.agencia.set(SHALOM_AGENCIES.find((a) => a.departamento === 'Cusco')!);
    expect(s.revisar()).toContain('DNI'); s.recibeDni.set('12345678'); expect(s.revisar()).toBe('');
  });
  it('sin destino no hay nada marcado: lo dice y lleva ahí el foco; se elige en un solo campo', async () => {
    const crear = vi.fn((_: unknown) => new Subject<Order>());
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), { api: { createOrder: crear } });
    await tocar('Continuar');
    const s = f.debugElement.injector.get(PedidoStore), i = el.querySelector<HTMLSelectElement>('select[name=destino]')!;
    s.nombre.set('Ana'); s.celular.set('987654321'); await pintar();
    expect([i.value, s.entrega(), el.querySelectorAll('input[type=radio]').length, texto().includes('Miraflores,')]).toEqual(['', '', 0, false]);
    await enviarForm();
    expect([crear.mock.calls.length, texto().includes('Elige a dónde te lo enviamos.'), document.activeElement === i]).toEqual([0, true, true]);
    i.value = 'provincia'; i.dispatchEvent(new Event('change')); await pintar();
    expect([s.entrega(), !!el.querySelector('n-agencia-shalom'), texto().includes('Shalom lo pide para entregar.'), texto().includes('No pedimos DNI')]).toEqual(['SHALOM', true, true, false]);
    i.value = 'Lince'; i.dispatchEvent(new Event('change')); await pintar();
    expect([s.entrega(), s.distrito(), !!el.querySelector('n-agencia-shalom')]).toEqual(['LIMA', 'Lince', false]);
  });
  it('el ícono de la bolsa regresa de «Tus datos» a la bolsa y no pierde lo escrito', async () => {
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1));
    const s = await aDatos();
    (TestBed.inject(Router).events as unknown as Subject<unknown>).next(new NavigationSkipped(1, '/cart', '')); await pintar();
    expect([s.fase(), cierres()]).toEqual(['bolsa', ['Continuar']]);
    await tocar('Continuar');
    expect([el.querySelector<HTMLInputElement>('input[name=name]')!.value, el.querySelector<HTMLSelectElement>('select[name=destino]')!.value, texto().includes('tu última compra')]).toEqual(['Ana', 'Lince', false]);
  });
  it('celular: si el botón no se ve, la barra lo tiene, con el total; si falta un dato, lo dice y lleva ahí', async () => {
    let avisar = (_: number) => {};
    vi.stubGlobal('IntersectionObserver', class { constructor(cb: (e: unknown[]) => void) { avisar = (r) => cb([{ intersectionRatio: r, isIntersecting: r > 0, boundingClientRect: { top: 900 } }]); } observe() {} disconnect() {} });
    const crear = vi.fn((_: unknown) => new Subject<Order>());
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), { api: { createOrder: crear } });
    await tocar('Continuar'); avisar(0); await pintar();
    const barra = () => el.querySelector<HTMLElement>('n-barra-compra')!, dice = () => barra().textContent!.replace(/\s+/g, ' ');
    expect([barra().hasAttribute('data-visible'), dice().includes('S/ 64'), dice().includes('Confirmar no te cobra')]).toEqual([true, true, true]);
    barra().querySelector('button')!.click(); await pintar();
    expect([dice().includes('Completa tu nombre'), document.activeElement === el.querySelector('input[name=name]'), crear.mock.calls.length]).toEqual([true, true, 0]);
    const s = f.debugElement.injector.get(PedidoStore); s.error.set(''); s.nombre.set('Ana'); s.celular.set('987654321'); s.distrito.set('Lince'); await pintar();
    expect(dice()).toContain('S/ 79con envío');
    barra().querySelector('button')!.click(); await pintar();
    expect(crear.mock.calls.length).toBe(1);
    avisar(1); await pintar(); expect(barra().hasAttribute('inert')).toBe(true);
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
    expect([crear.mock.calls.length, texto().includes('Elige tu agencia Shalom')]).toEqual([0, true]);
    const busca = el.querySelector<HTMLInputElement>('n-agencia-shalom input')!;
    busca.value = 'huaraz'; busca.dispatchEvent(new Event('input')); await pintar();
    el.querySelector<HTMLButtonElement>('.agencias button')!.click(); await pintar();
    await enviarForm();
    expect(crear.mock.calls[0][0]).toMatchObject({ deliveryMethod: 'SHALOM', shippingAgency: 'Huaraz: Av. 27 de Noviembre', shippingDepartment: 'Ancash', shippingName: 'Ana', shippingPhone: '987654321', shippingDni: '12345678' });
  });
  it('cambiar quién recibe vacía su DNI, nombre y celular, en los dos sentidos y aunque se vuelva a la bolsa', async () => {
    const crear = vi.fn((_: unknown) => new Subject<Order>());
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1), { api: { createOrder: crear } });
    const s = await aDatos();
    s.entrega.set('SHALOM'); s.agencia.set(SHALOM_AGENCIES[0]); await pintar();
    const campo = (t: string) => [...el.querySelectorAll('.campos label.campo')].find((l) => l.querySelector('span')!.textContent!.startsWith(t))?.querySelector('input');
    const escribir = async (t: string, v: string) => { const i = campo(t)!; i.value = v; i.dispatchEvent(new Event('input')); await pintar(); };
    const otro = async () => { el.querySelector<HTMLInputElement>('input[name=otro]')!.click(); await pintar(); };
    await escribir('Tu DNI', '11111111');
    await otro();
    expect([campo('Tu DNI'), campo('Su DNI')?.value, campo('Su nombre')?.value, campo('Su celular')?.value]).toEqual([undefined, '', '', '']);
    await enviarForm();
    // Sin su nombre no sale a nombre de quien compra.
    expect([crear.mock.calls.length, texto().includes('Quién recibe'), texto().includes('Escribe el nombre y el celular de quien recibe')]).toEqual([0, true, true]);
    await escribir('Su DNI', '22222222');
    await tocar('Volver a mi bolsa'); await tocar('Continuar');
    expect([campo('Tu DNI'), campo('Su DNI')?.value]).toEqual([undefined, '22222222']);
    await escribir('Su nombre', 'Luz'); await escribir('Su celular', '999888777');
    await otro();
    expect([campo('Tu DNI')?.value, campo('Su nombre'), s.recibeNombre(), s.recibeCelular()]).toEqual(['', undefined, '', '']);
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
    expect(crear.mock.calls[0][0]).toMatchObject({ beautyItems: [{ slug: SOL, quantity: 2 }], items: [{ productId: 1, quantity: 2 }], payOnDelivery: true });
    // En stock, todo se paga al recibir: no hay nada que adelantar.
    expect([texto().includes('Pagas S/ 353 (con envío) cuando te entregamos el pedido, con Yape, Plin o transferencia.'), texto().includes('Cómo pagar')]).toEqual([true, false]);
    await tocar('Enviar por WhatsApp');
    expect(decodeURIComponent(abrir.mock.calls[0][0])).toContain('*Pago:* al recibir\n\nQuiero coordinar la entrega.');
    expect([TestBed.inject(BolsaBellezaService).vacia(), TestBed.inject(CartService).isEmpty()]).toEqual([true, true]);
  });
  it('para negocios: 19 productos, tres precios, misma bolsa y columna vigente', async () => {
    await montarPagina(MayoristaComponent);
    const b = TestBed.inject(BolsaBellezaService);
    expect([el.querySelectorAll('.lista li').length, el.querySelectorAll('.lista n-cantidad').length, el.querySelectorAll('dl .vigente').length]).toEqual([19, 19, 0]);
    expect(el.querySelector('details')!.open).toBe(false);
    await tocar('Una unidad más de Cica Cooling');
    expect([b.cantidadDe(SOL), el.querySelector('dl .vigente dt')!.textContent]).toEqual([1, '1 a 5']);
    b.fijar(SOL, 6); await pintar();
    expect([el.querySelector('dl .vigente dt')!.textContent, el.querySelector('n-barra-compra')!.textContent!.includes('Ahorras S/ 30')]).toEqual(['Desde 6', true]);
    expect(el.querySelector('n-barra-compra a')!.getAttribute('href')).toBe('/cart');
  });
  it('mi pedido: con solo un pack no pide perfumes, y dice el envío si el servidor lo manda', async () => {
    const PACK = { id: 1, promotionId: 3, promoName: 'Pack 3', unitPricePen: 214, quantity: 1, subtotalPen: 214, profitPen: 0 };
    for (const [envio, gratis] of [[15, false], [null, false], [undefined, false], [15, true]] as const) {
      const pedido = { orderCode: 'AS-0007', channel: 'STOCK', totalPen: 214, items: [], promos: [PACK], beautyItems: [], freeShipping: gratis, ...(envio === undefined ? {} : { shippingPen: envio }) } as unknown as Order;
      await montarPagina(MiPedidoComponent, () => {}, { api: { getOrderByCode: () => of(pedido) } });
      const s = f.debugElement.injector.get(EditarPedidoStore); s.codigo.set('AS-0007'); s.celular.set('987654321'); s.buscar(); await pintar();
      expect([texto().includes('Pack Pack 3'), texto().includes('al menos un perfume'), texto().includes('EnvíoS/ 15'), texto().includes('Total con envíoS/ 229')]).toEqual([true, false, envio === 15 && !gratis, envio === 15 && !gratis]);
      if (gratis) break;
      f.destroy(); el.remove(); TestBed.resetTestingModule();
    }
  });
  it('mi pedido, provincia con más de 5 unidades: «desde», y si no se sabe a dónde va, no lo da por hecho', async () => {
    const UNO = { id: 1, slug: SOL, productName: 'Tocobo', unitPricePen: 59 };
    const FIJO = 'Envío desde S/ 20, lo confirmamos por WhatsApp.', SI = 'Si va a provincia: envío desde S/ 20, lo confirmamos por WhatsApp.';
    for (const [n, extra, dice] of [[6, { deliveryMethod: 'SHALOM' }, FIJO], [6, {}, SI], [5, { deliveryMethod: 'SHALOM' }, ''], [6, { deliveryMethod: 'LIMA' }, ''], [6, { payOnDelivery: true }, ''], [6, { shippingPen: undefined }, '']] as [number, object, string][]) {
      const pedido = { orderCode: 'AS-0008', channel: 'STOCK', totalPen: n * 59, items: [], promos: [], beautyItems: [{ ...UNO, quantity: n, subtotalPen: n * 59 }], freeShipping: false, shippingPen: null, ...extra } as unknown as Order;
      await montarPagina(MiPedidoComponent, () => {}, { api: { getOrderByCode: () => of(pedido) } });
      const s = f.debugElement.injector.get(EditarPedidoStore); s.codigo.set('AS-0008'); s.celular.set('987654321'); s.buscar(); await pintar();
      const nota = [...el.querySelectorAll('.resumen .nota')].map((x) => x.textContent!.replace(/\s+/g, ' ').trim()).find((x) => x.includes('confirmamos')) ?? '';
      expect([n, extra, nota]).toEqual([n, extra, dice]);
      f.destroy(); el.remove(); TestBed.resetTestingModule();
    }
    await montarPagina(MiPedidoComponent);
  });
  it('datos: al sumar a otro pedido no anuncia un total con envío que no es el final', async () => {
    await montarPagina(CarritoComponent, (b) => b.fijar(SOL, 1));
    const s = await aDatos(); expect(texto()).toContain('Total con envíoS/ 79');
    s.sumarAPedido.set(true); await pintar();
    expect([texto().includes('S/ 79'), texto().includes('Lo que agregas, sin envíoS/ 64'), texto().includes('El nuevo total de tu pedido, con su envío, sale al confirmar.')]).toEqual([false, true, true]);
  });
  it('mi pedido: repite el último pedido con los precios de hoy', async () => {
    await montarPagina(MiPedidoComponent, (b) => { b.fijar(SOL, 2); b.anotarEnvio(); b.confirmarEnvio(); });
    const b = TestBed.inject(BolsaBellezaService), ir = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    expect([b.vacia(), texto().includes('Tu último pedido de belleza'), texto().includes('S/ 128')]).toEqual([true, true, true]);
    await tocar('Repetir pedido');
    expect([b.cantidadDe(SOL), ir.mock.calls[0][0]]).toEqual([2, '/cart']);
  });
});
