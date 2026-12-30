import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Observable, of } from 'rxjs';
import TIENDA from '../../../../../public/contenido/tienda.json';
import { Order } from '../../../models/api.models';
import { SHALOM_AGENCIES } from '../../../data/shalom-agencies';
import { CartService } from '../../../services/cart.service';
import { BolsaBellezaService } from '../../nucleo/bolsa-belleza.service';
import { ContenidoService, conPalancas } from '../../nucleo/contenido.service';
import { EnvioService, PROVINCIA } from '../../nucleo/envio.service';
import { Palanca } from '../../nucleo/modelos';
import { PedidoStore } from '../../nucleo/pedido.store';
import { Montaje, montar, perfume } from '../../nucleo/pruebas.ayuda';
import { RegaloService } from '../../nucleo/regalo.service';
import { leerTienda } from '../../nucleo/validar-contenido';
import { CompromisosComponent, EncabezadoComponent, SiAlgoComponent } from '../../ui';
import { InicioComponent } from '../inicio/inicio.component';
import { ProductoBellezaComponent } from '../producto-belleza/producto-belleza.component';
import { CarritoComponent } from './carrito.component';

const SOL = 'tocobo-cica-cooling-sun-stick';
const orden = { orderCode: 'AS-0050', totalPen: 64, remainingPen: 0, items: [], shippingPen: 20, beautyItems: [{ id: 1, slug: SOL, productName: 'x', unitPricePen: 64, quantity: 1, subtotalPen: 64 }] } as unknown as Order;

describe('palancas', () => {
  let f: ComponentFixture<unknown>, el: HTMLElement, abrir: ReturnType<typeof vi.fn>;
  const pintar = async () => { f.detectChanges(); await f.whenStable(); await new Promise((r) => setTimeout(r)); f.detectChanges(); };
  const texto = (q = '') => (q ? el.querySelector(q)! : el).textContent!.replace(/\s+/g, ' ');
  const tocar = async (t: string) => { [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => !b.closest('[inert]') && b.textContent!.trim().startsWith(t))!.click(); await pintar(); };
  async function pagina(van: Palanca[], c: Type<unknown> = CarritoComponent, preparar: (b: BolsaBellezaService, c: CartService) => void = (b) => b.fijar(SOL, 1), m: Montaje = {}) {
    abrir = vi.fn(); vi.stubGlobal('open', abrir); vi.stubGlobal('scrollTo', () => {});
    montar({ stock: { 1: 5 }, productos: of([perfume(1)]), ...m });
    TestBed.inject(ContenidoService)['cruda'].update((t) => ({ ...t, palancas: { ...t.palancas, ...Object.fromEntries(van.map((k) => [k, true])) } }));
    preparar(TestBed.inject(BolsaBellezaService), TestBed.inject(CartService));
    f = TestBed.createComponent(c); el = f.nativeElement; document.body.append(el); await pintar();
  }
  afterEach(() => { vi.unstubAllGlobals(); f?.destroy(); el?.remove(); TestBed.resetTestingModule(); });
  const mensaje = () => decodeURIComponent(abrir.mock.calls[0][0]);
  const aProvincia = async () => {
    TestBed.inject(EnvioService).elegir(PROVINCIA); await pintar(); await tocar('Continuar');
    const s = f.debugElement.injector.get(PedidoStore), a = SHALOM_AGENCIES.find((x) => x.departamento === 'Cusco')!;
    s.nombre.set('Ana'); s.celular.set('987654321'); s.elegirDepartamento('Cusco'); s.agencia.set(a); await pintar(); return s;
  };
  const confirmar = async () => { el.querySelector('form')!.dispatchEvent(new Event('submit')); await pintar(); };

  it('en el archivo van prendidas las que ganaron en las pruebas; apagadas no cambian ni un texto', () => {
    const { tienda } = leerTienda(TIENDA);
    expect(tienda.palancas).toEqual({ provinciaAdelanto: true, clientesReales: false, regalo: false, compararPrecio: true, ayudaElegir: true, sinSalir: false, fechaLlegada: true, vuelta3: true, destinoSimple: false });
    const apagada = { ...tienda, palancas: Object.fromEntries(Object.keys(tienda.palancas).map((k) => [k, false])) as typeof tienda.palancas };
    expect(conPalancas(apagada)).toBe(apagada);
  });
  it('cada frase que se cambia existe en la tienda, y prendida no queda la de antes', () => {
    const { tienda } = leerTienda(TIENDA), { siPalanca, ...resto } = tienda, todo = JSON.stringify(resto);
    for (const x of Object.values(siPalanca)) for (const [a] of Object.entries({ ...x!.frases, ...x!.ayuda })) expect(todo).toContain(JSON.stringify(a).slice(1, -1));
    const dichos: string[] = [], junta = (v: unknown): void => { if (typeof v === 'string') dichos.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(junta); };
    junta({ ...conPalancas({ ...tienda, palancas: { ...tienda.palancas, provinciaAdelanto: true } }), siPalanca: null });
    // «pago_provincia» sigue para lo que lleva perfumes por encargo.
    expect(dichos.filter((x) => /provincia se paga antes|provincia, antes del env|Pagas antes: Yape/i.test(x))).toEqual(['A provincia se paga antes del envío.']);
  });
  it('provincia: los dos montos en ficha, bolsa, datos, confirmación y WhatsApp', async () => {
    const crear = vi.fn((_: unknown): Observable<Order> => of(orden));
    await pagina(['provinciaAdelanto'], CarritoComponent, undefined, { api: { createOrder: crear } });
    expect(texto()).not.toMatch(/S\/ 20 ahora|el resto|cuando llega a tu agencia/); expect(texto('n-medios-pago')).toContain('En Lima pagas al recibir.');
    const s = await aProvincia(); s.recibeDni.set('12345678'); await pintar();
    for (const t of ['Pagas S/ 20 ahora y S/ 64 cuando llega a tu agencia.', 'Pagas ahoraS/ 20', 'Pagas cuando llegaS/ 64', 'Confirmar no te cobra.', 'te damos la clave para recogerlo']) expect(texto()).toContain(t);
    expect(texto()).not.toContain('antes del envío');
    await confirmar(); expect(texto()).toContain('Pagas S/ 20 ahora y S/ 64 cuando llega a tu agencia');
    await tocar('Enviar por WhatsApp');
    expect(mensaje()).toContain('*Total con envío:* S/ 84.00\n*Pago ahora (envío):* S/ 20.00\n*Cuando llega a la agencia:* S/ 64.00, antes de la clave para recogerlo\n\nQuiero pagar el envío');
    expect(crear.mock.calls[0][0]).not.toHaveProperty('payOnDelivery');
  });
  it('provincia: con 6 o más el envío se confirma; el encargo y Lima siguen igual', async () => {
    await pagina(['provinciaAdelanto'], CarritoComponent, (b) => b.fijar(SOL, 6));
    TestBed.inject(EnvioService).elegir(PROVINCIA); await pintar();
    expect(texto('n-medios-pago')).toContain('Pagas el envío ahora (desde S/ 20, te confirmamos el monto) y S/ 354 cuando llega a tu agencia.');
    TestBed.inject(EnvioService).elegir('Lince'); await pintar(); expect(texto('n-medios-pago')).toBe('Pagas al recibir con Yape, Plin o transferencia; o antes, con tarjeta.');
    f.destroy(); el.remove(); TestBed.resetTestingModule();
    await pagina(['provinciaAdelanto'], CarritoComponent, (b, c) => c.addItem(perfume(1), 3, 'CONSOLIDADO', 90));
    TestBed.inject(EnvioService).elegir(PROVINCIA); await pintar();
    expect([texto('n-medios-pago').includes('Lo separas con un adelanto'), texto().includes('cuando llega a tu agencia')]).toEqual([true, false]);
  });
  it('el adelanto solo lo ve quien eligió provincia: ni sin destino ni con un distrito de Lima', async () => {
    const dice = /S\/ 20 ahora|S\/ 20 y|resto al llegar|el resto cuando/;
    for (const c of [EncabezadoComponent, CarritoComponent, ProductoBellezaComponent, InicioComponent] as Type<unknown>[]) {
      await pagina(['provinciaAdelanto'], c, undefined, c === ProductoBellezaComponent ? { providers: [{ provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ slug: SOL })), snapshot: {} } }] } : {});
      const e = TestBed.inject(EnvioService), v: boolean[] = [];
      for (const d of ['', 'Lince', 'Ancón', PROVINCIA]) { e.elegir(d); await pintar(); v.push(dice.test(texto())); }
      // En la portada, sin destino, una línea en la columna «Provincia» de la franja de entrega.
      expect([c.name, v]).toEqual([c.name, [c === InicioComponent, false, false, true]]);
      if (c === InicioComponent) { e.elegir(''); await pintar(); expect(texto().match(/S\/ 20 ahora/g)!.length).toBe(1); }
      f.destroy(); el.remove(); TestBed.resetTestingModule();
    }
  });
  it('fecha de llegada: en bolsa, datos y confirmación, contada desde que se paga; el encargo no cambia', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-30T15:00:00-05:00') });
    try {
      await pagina(['fechaLlegada'], CarritoComponent, undefined, { api: { createOrder: () => of(orden) } });
      const e = TestBed.inject(EnvioService); expect(texto('n-destino')).not.toContain('Fecha estimada');
      e.elegir('Lince'); await pintar(); expect(texto('n-destino')).toContain('Si confirmas hoy, llega entre el jue 31 de diciembre y el sáb 2 de enero'); expect(texto('n-destino')).toContain('Fecha estimada, sin contar domingos ni feriados.');
      const s = await aProvincia(); s.recibeDni.set('12345678'); await pintar();
      expect(texto('.destino .llega')).toContain('Si pagas hoy, llega entre el sáb 2 y el mié 6 de enero.'); expect(texto()).not.toContain('2 a 5 días');
      await confirmar(); expect(texto()).toContain('Si pagas hoy, llega entre el sáb 2 y el mié 6 de enero. Fecha estimada, sin contar domingos ni feriados.');
      f.destroy(); el.remove(); TestBed.resetTestingModule();
      await pagina(['fechaLlegada'], CarritoComponent, (b, c) => c.addItem(perfume(1), 3, 'CONSOLIDADO', 90));
      for (const d of [PROVINCIA, 'Lince']) { TestBed.inject(EnvioService).elegir(d); await pintar(); expect(texto()).not.toMatch(/Fecha estimada|de enero/); }
    } finally { vi.useRealTimers(); }
  });
  it('empaque de regalo: nunca marcado, suma a la vista y va en el mensaje con la tarjeta', async () => {
    await pagina(['regalo'], CarritoComponent, undefined, { api: { createOrder: () => of({ ...orden, shippingPen: 15 } as Order) } });
    TestBed.inject(EnvioService).elegir('Lince'); await tocar('Continuar');
    const s = f.debugElement.injector.get(PedidoStore), r = TestBed.inject(RegaloService);
    s.nombre.set('Ana'); s.celular.set('987654321');
    el.querySelector<HTMLInputElement>('input[name=regalo]')!.click(); await pintar();
    const caja = el.querySelector<HTMLInputElement>('input[name=empaque]')!; expect([caja.checked, texto().includes('tarjeta escrita, S/ 10'), texto().includes('Total con envíoS/ 79')]).toEqual([false, true, true]);
    caja.click(); await pintar(); expect(texto()).toContain('Total con envíoS/ 89');
    r.tarjeta.set('Feliz día, mamá'); await pintar(); await confirmar(); expect(texto()).toContain('Total con envíoS/ 89');
    await tocar('Enviar por WhatsApp');
    for (const t of ['*Empaque de regalo con tarjeta:* S/ 10.00\nTarjeta: «Feliz día, mamá»', '*Total con envío y empaque:* S/ 89.00']) expect(mensaje()).toContain(t);
    expect([r.monto(), r.tarjeta()]).toEqual([0, '']);
  });
  it('regalo a provincia: el DNI de quien recibe se pide por WhatsApp; el de uno mismo, en el formulario', async () => {
    await pagina(['regalo'], CarritoComponent, undefined, { api: { createOrder: () => of(orden) } });
    const s = await aProvincia(); expect(el.querySelector('input[name=dni]')).not.toBeNull();
    el.querySelector<HTMLInputElement>('input[name=regalo]')!.click(); await pintar();
    expect([el.querySelector('input[name=dni]'), s.recibeOtro(), texto().includes('El DNI de quien lo recoge te lo pedimos por WhatsApp.')]).toEqual([null, true, true]);
  });
  it('sin salir: garantía desplegable, pago arriba en «Tus datos» y el DNI por WhatsApp', async () => {
    await pagina(['sinSalir'], CompromisosComponent);
    expect([el.querySelectorAll('a').length, texto('details')]).toEqual([0, expect.stringContaining('dentro de los 7 días')]);
    f.destroy(); el.remove(); TestBed.resetTestingModule();
    await pagina(['sinSalir'], SiAlgoComponent); expect(el.querySelector('a')).toBeNull();
    f.destroy(); el.remove(); TestBed.resetTestingModule();
    const crear = vi.fn((_: unknown): Observable<Order> => of(orden));
    await pagina(['sinSalir', 'provinciaAdelanto'], CarritoComponent, undefined, { api: { createOrder: crear } });
    await aProvincia();
    expect(el.querySelector('input[name=dni]')).toBeNull(); expect(texto('.arriba')).toContain('S/ 84 con envío');
    expect(texto('.arriba')).toContain('Pagas S/ 20 ahora y S/ 64 cuando llega a tu agencia.');
    await confirmar(); expect(crear.mock.calls[0][0]).toMatchObject({ deliveryMethod: 'SHALOM', shippingDni: '' });
    await tocar('Enviar por WhatsApp'); expect(mensaje()).toContain('DNI: se lo envío en este chat');
  });
  it('destinoSimple: dos botones; Provincia ya queda resuelta y Lima pide el distrito', async () => {
    const crear = vi.fn((_: unknown): Observable<Order> => of({ ...orden, shippingPen: 15 } as Order));
    await pagina(['destinoSimple', 'provinciaAdelanto'], CarritoComponent, undefined, { api: { createOrder: crear } });
    const e = TestBed.inject(EnvioService), zona = (v: string) => el.querySelector<HTMLInputElement>(`n-destino input[value=${v}]`)!;
    expect([texto('n-destino fieldset'), el.querySelector('n-destino select'), el.querySelector('n-destino input:checked')]).toEqual(['¿A dónde te lo enviamos?Lima y CallaoA domicilio, desde S/ 15ProvinciaCualquier otra ciudad, S/ 20', null, null]);
    zona('provincia').click(); await pintar();
    expect([e.destino(), el.querySelector('n-destino select'), texto('n-destino').includes('Tu agencia Shalom la eliges después')]).toEqual([PROVINCIA, null, true]);
    zona('lima').click(); await pintar();
    expect([e.destino(), el.querySelectorAll('n-destino option').length, texto('n-destino').includes('Elige tu distrito y te decimos el total')]).toEqual(['', 51, true]);
    // En «Tus datos» sigue en Lima; sin distrito no se confirma y el foco va ahí.
    await tocar('Continuar'); const s = f.debugElement.injector.get(PedidoStore); s.nombre.set('Ana'); s.celular.set('987654321'); await pintar(); await confirmar();
    const sel = el.querySelector<HTMLSelectElement>('select[name=destino]')!; expect([crear.mock.calls.length, zona('lima').checked, document.activeElement === sel]).toEqual([0, true, true]);
    sel.value = 'Lince'; sel.dispatchEvent(new Event('change')); await pintar();
    expect([s.entrega(), s.distrito(), texto().includes('Total con envíoS/ 79'), texto('.pagos').includes('Pago antes, también con tarjeta')]).toEqual(['LIMA', 'Lince', true, true]);
    zona('provincia').click(); await pintar(); expect([s.entrega(), !!el.querySelector('n-agencia-shalom')]).toEqual(['SHALOM', true]);
    zona('lima').click(); await pintar(); expect([s.entrega(), s.distrito(), zona('lima').checked]).toEqual(['', '', true]);
    el.querySelector<HTMLSelectElement>('select[name=destino]')!.value = 'Lince'; el.querySelector('select[name=destino]')!.dispatchEvent(new Event('change')); await pintar(); await confirmar();
    expect(crear.mock.calls[0][0]).toMatchObject({ deliveryMethod: 'LIMA', shippingAddress: expect.stringContaining('Lince') });
  });
  it('destinoSimple: sin elegir nada, el foco va a los botones; un lugar fuera de la lista cuenta como Lima', async () => {
    await pagina(['destinoSimple']); await tocar('Continuar'); const s = f.debugElement.injector.get(PedidoStore); s.nombre.set('Ana'); s.celular.set('987654321'); await pintar(); await confirmar();
    expect([texto().includes('Elige a dónde te lo enviamos.'), (document.activeElement as HTMLInputElement).value]).toEqual([true, 'lima']);
    s.entrega.set('LIMA'); s.distrito.set('Huachipa'); await pintar();
    expect([el.querySelector<HTMLInputElement>('n-destino input[value=lima]')!.checked, el.querySelector<HTMLSelectElement>('select[name=destino]')!.value]).toEqual([true, 'Huachipa']);
  });
});
