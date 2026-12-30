import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { MAX_UNIDADES, renglonesDeCajas, sanearRenglones, tramoDe } from './cuenta-bolsa';
import { ContenidoService } from './contenido.service';
import { montar, enConsulta } from './pruebas.ayuda';

const TOCOBO = 'tocobo-cica-cooling-sun-stick'; // 64 / 59 / 54
const COTTON = 'tocobo-cotton-soft-sun-stick'; // 66 / 61 / 56
const ANUA = 'anua-niacinamide-txa-serum'; // 116 / 108 / 100
const MADECA = 'centellian24-madeca-cream-time-reverse';
const BOLSA = 'nurevia_bolsa_v1', CAJAS = 'nurevia_cajas_v1', ENVIO = 'nurevia_ultimo_pedido_v1';

const abrir = (guardado: Record<string, unknown> = {}, leido = true) => {
  TestBed.resetTestingModule();
  montar({ productos: NEVER });
  enConsulta(MADECA);
  for (const [k, v] of Object.entries(guardado)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  const b = TestBed.inject(BolsaBellezaService);
  if (leido) TestBed.inject(ContenidoService).estado.set('listo');
  TestBed.inject(ApplicationRef).tick();
  return b;
};

beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); TestBed.resetTestingModule(); delete (window as any).ttq; });

describe('precio según el total de unidades', () => {
  it('límites 1, 5, 6, 11 y 12: el precio vale para todas', () => {
    expect([0, 1, 5, 6, 11, 12, 13, 120].map(tramoDe)).toEqual([1, 1, 1, 6, 6, 12, 12, 12]);
    const b = abrir();
    const con = (n: number) => { b.fijar(TOCOBO, n); return [b.tramo(), b.total(), b.sinRebaja(), b.ahorro(), b.fraseAhorro()]; };
    expect(con(1)).toEqual([1, 64, 64, 0, '']);
    expect(con(5)).toEqual([1, 320, 320, 0, '']);
    expect(con(6)).toEqual([6, 354, 384, 30, 'Ahorras S/ 30']);
    expect(con(11)).toEqual([6, 649, 704, 55, 'Ahorras S/ 55']);
    expect(con(12)).toEqual([12, 648, 768, 120, 'Ahorras S/ 120']);
    expect(con(5)).toEqual([1, 320, 320, 0, '']);
  });
  it('mezcla: cuenta el total surtido y cada producto usa su propio precio', () => {
    const b = abrir();
    b.agregar(TOCOBO, 3); b.agregar(ANUA, 2);
    expect([b.tramo(), b.total()]).toEqual([1, 3 * 64 + 2 * 116]);
    expect(b.agregar(COTTON).mensaje).toBe('Agregaste Cotton Soft Sun Stick. Todo tu pedido bajó al precio de 6.');
    expect(b.renglones().map((r) => [r.producto.slug, r.cantidad, r.precioUnidad, r.subtotal])).toEqual([[TOCOBO, 3, 59, 177], [ANUA, 2, 108, 216], [COTTON, 1, 61, 61]]);
    expect(b.total()).toBe(177 + 216 + 61);
    expect(b.fijar(ANUA, 1).mensaje).toBe('Con menos de 6 vuelve el precio de 1 a 5.');
    b.quitar(TOCOBO);
    expect(b.renglones().map((r) => r.producto.slug)).toEqual([ANUA, COTTON]);
    expect(b.total()).toBe(116 + 66);
  });
  it('avance: solo con 4, 5, 10 y 11, con los dos totales reales y cumpliendo lo que dice', () => {
    const b = abrir();
    const salen: number[] = [];
    for (let n = 1; n <= 14; n++) { b.fijar(TOCOBO, n); if (b.avance()) salen.push(n); }
    expect(salen).toEqual([4, 5, 10, 11]);
    b.vaciar();
    expect(b.avance()).toBeNull();
    b.agregar(ANUA, 3); b.agregar(TOCOBO, 1);
    const a = b.avance()!;
    expect(a).toMatchObject({ faltan: 2, meta: 6, hoy: { unidades: 4, total: 412 }, con: { unidades: 6, total: 3 * 108 + 3 * 59 } });
    expect(a.referencia.slug).toBe(TOCOBO);
    expect(a.titulo).toBe('Con 2 más, todo baja al precio de 6.');
    expect(a.detalle).toBe('Hoy pagas S/ 412 por 4. Con 2 más de Cica Cooling Sun Stick pagarías S/ 501 por 6.');
    expect(b.agregarAvance().ok).toBe(true);
    expect([b.total(), b.unidades(), b.avance()]).toEqual([a.con.total, 6, null]);
    expect(b.agregarAvance().ok).toBe(false);
    b.fijar(TOCOBO, 8); // 11 en total
    const c = b.avance()!;
    b.agregarAvance();
    expect([c.meta, c.faltan, c.con.total]).toEqual([12, 1, b.total()]);
  });
  it('escala de la ficha: marca el precio que tendría al agregar', () => {
    const b = abrir(), p = TestBed.inject(ContenidoService).producto(TOCOBO)!;
    const v = (n?: number) => b.escala(p, n).find((f) => f.vigente)!.desde;
    expect(b.escala(p, 1).map((f) => [f.desde, f.precio, f.texto])).toEqual([[1, 64, 'S/ 64'], [6, 59, 'S/ 59'], [12, 54, 'S/ 54']]);
    expect([v(), v(5), v(6), v(12)]).toEqual([1, 1, 6, 12]);
    b.agregar(ANUA, 5);
    expect([v(), v(1), v(7)]).toEqual([1, 6, 12]);
    expect(b.escala(TestBed.inject(ContenidoService).producto(MADECA)!)).toEqual([]);
  });
});

describe('cantidades y tope', () => {
  it('acepta de 1 a 120 y no cambia nada cuando rechaza', () => {
    const b = abrir();
    expect(b.agregar(TOCOBO, MAX_UNIDADES).ok).toBe(true);
    expect(b.agregar(ANUA)).toMatchObject({ ok: false, motivo: 'tope' });
    expect(b.fijar(TOCOBO, 121)).toMatchObject({ ok: false, motivo: 'tope' });
    expect(b.unidades()).toBe(MAX_UNIDADES);
    expect(b.fijar(TOCOBO, NaN).ok).toBe(false);
    b.fijar(TOCOBO, 2.9);
    expect(b.cantidadDe(TOCOBO)).toBe(2);
    b.fijar(TOCOBO, -4);
    expect([b.vacia(), b.pedirPorWhatsApp().motivo]).toEqual([true, 'vacia']);
    expect([b.agregar('inventado').motivo, b.agregar(MADECA).motivo]).toEqual(['no-disponible', 'consultar']);
    expect(b.agregarVarios([TOCOBO, ANUA])).toEqual({ ok: true, mensaje: '2 productos agregados a tu bolsa.' });
    expect(b.agregarVarios([COTTON, MADECA])).toMatchObject({ ok: false, mensaje: 'Agregamos 1 de 2 a tu bolsa.' });
  });
});

describe('guardado y migración', () => {
  it('se guarda, vuelve igual y aguanta datos dañados', () => {
    let b = abrir();
    b.agregar(TOCOBO, 2); b.agregar(ANUA);
    b = abrir({ [BOLSA]: localStorage.getItem(BOLSA)! });
    expect([b.cantidadDe(TOCOBO), b.cantidadDe(ANUA)]).toEqual([2, 1]);
    for (const malo of ['{', 'null', '[]', '{"renglones":"x"}', '{"renglones":[["a"],[1,2],["b",-1],["c",1.5],null]}']) expect(abrir({ [BOLSA]: malo }).unidades()).toBe(0);
    expect(sanearRenglones([['a', 100], ['a', 10], ['b', 50], ['c', 1]])).toEqual([['a', 110], ['b', 10]]);
  });
  it('las cajas anteriores pasan solas: nada se pierde y ocurre una sola vez', () => {
    const cajas = { cajas: [{ id: 'a', tamano: 6, espacios: [TOCOBO, null, TOCOBO, ANUA, null, null] }, { id: 'b', tamano: 12, espacios: [TOCOBO, COTTON, 5] }], activa: 'a' };
    let b = abrir({ [CAJAS]: cajas });
    expect([b.cantidadDe(TOCOBO), b.cantidadDe(ANUA), b.cantidadDe(COTTON), b.unidades()]).toEqual([3, 1, 1, 5]);
    expect([localStorage.getItem(CAJAS), b.total()]).toEqual([null, 3 * 64 + 116 + 66]);
    // Si además ya había algo en la bolsa nueva, se suma.
    b = abrir({ [CAJAS]: cajas, [BOLSA]: { renglones: [[ANUA, 2]] } });
    expect([b.cantidadDe(ANUA), b.unidades()]).toEqual([3, 7]);
    for (const malo of [null, 'x', {}, { cajas: 'x' }, { cajas: [null, { espacios: 3 }] }]) expect(renglonesDeCajas(malo)).toEqual([]);
  });
  it('avisa lo que ya no se vende y lo que ahora se consulta', () => {
    const b = abrir({ [CAJAS]: { cajas: [{ id: 'a', tamano: 6, espacios: [MADECA, MADECA, 'retirado', TOCOBO, null, null] }] } });
    expect(b.avisoRetirados()).toBe('Quitamos 1 producto que ya no está disponible. Madeca Cream Time Reverse se quitó de tu bolsa: su precio se consulta por WhatsApp.');
    expect([b.unidades(), JSON.parse(localStorage.getItem(BOLSA)!)]).toEqual([1, { renglones: [[TOCOBO, 1]] }]);
  });
  it('mientras no se lee el catálogo publicado no borra nada: solo no lo cuenta', () => {
    const b = abrir({ [BOLSA]: { renglones: [['producto-nuevo', 2], [TOCOBO, 1]] } }, false);
    expect([b.unidades(), b.total(), b.avisoRetirados(), b.cantidadDe('producto-nuevo')]).toEqual([1, 64, '', 2]);
  });
  it('copia los cambios de otra pestaña', () => {
    const b = abrir();
    localStorage.setItem(BOLSA, JSON.stringify({ renglones: [[TOCOBO, 4]] }));
    window.dispatchEvent(new StorageEvent('storage', { key: BOLSA }));
    expect(b.unidades()).toBe(4);
  });
});

describe('pedido por WhatsApp', () => {
  it('mensaje completo y limpio', () => {
    const b = abrir();
    b.agregar(TOCOBO, 5); b.agregar(ANUA);
    expect(b.mensajeWhatsApp({ nombre: ' Ana *X*\n', ciudad: 'Arequipa' })).toBe([
      'Hola, Nurevia. Soy Ana X, de Arequipa. Quiero hacer este pedido:', '',
      '- 5 x Tocobo Cica Cooling Sun Stick (18 g): S/ 59 c/u = S/ 295',
      '- 1 x Anua Niacinamide 10% + TXA 4% (30 ml): S/ 108', '',
      '*Total: S/ 403* (6 unidades, precio desde 6)', '',
      '¿Me confirman disponibilidad, pago y entrega?',
    ].join('\n'));
    b.fijar(TOCOBO, 0);
    expect(b.mensajeWhatsApp()).toContain('Hola, Nurevia. Quiero hacer este pedido:\n\n- 1 x Anua');
    expect(b.mensajeWhatsApp()).toContain('*Total: S/ 116* (1 unidad)');
  });
  it('abre WhatsApp, avisa a los píxeles, no cuenta como compra y no vacía la bolsa', () => {
    const b = abrir();
    const ventana = vi.spyOn(window, 'open').mockReturnValue(null);
    const track = vi.fn(); (window as any).ttq = { track };
    b.agregar(TOCOBO); b.fijar(TOCOBO, 6); b.fijar(TOCOBO, 6);
    expect(b.pedirPorWhatsApp({ nombre: 'Ana' }).ok).toBe(true);
    vi.runAllTimers();
    expect(decodeURIComponent(String(ventana.mock.calls[0][0]))).toContain('S/ 354');
    expect(track.mock.calls.map((x) => x[0])).toEqual(['AddToCart', 'AddToCart', 'InitiateCheckout', 'Contact']);
    expect(track.mock.calls[2][1]).toMatchObject({ value: 354, currency: 'PEN', quantity: 6 });
    expect([b.unidades(), b.porConfirmar(), b.ultimo()?.confirmado]).toEqual([6, true, false]);
  });
  it('confirmar guarda el último pedido y repetirlo no duplica', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    let b = abrir();
    b.confirmarEnvio();
    b.agregar(TOCOBO, 2); b.agregar(ANUA, 4);
    b.pedirPorWhatsApp();
    b.agregar(COTTON); // cambió la bolsa: ya no es el pedido que se abrió
    expect(b.porConfirmar()).toBe(false);
    b.confirmarEnvio();
    expect(b.unidades()).toBe(7);
    b.quitar(COTTON);
    expect(b.porConfirmar()).toBe(true);
    b.descartarEnvio();
    expect(b.porConfirmar()).toBe(false);
    b.pedirPorWhatsApp(); b.confirmarEnvio();
    expect([b.vacia(), b.porConfirmar()]).toEqual([true, false]);
    expect(b.ultimo()).toMatchObject({ unidades: 6, total: 2 * 59 + 4 * 108, faltan: 0 });
    b = abrir({ [ENVIO]: localStorage.getItem(ENVIO)! });
    b.agregar(ANUA, 5);
    expect(b.repetirUltimo()).toEqual({ ok: true, mensaje: 'Tu último pedido está en la bolsa, con los precios de hoy.' });
    b.repetirUltimo();
    expect([b.cantidadDe(TOCOBO), b.cantidadDe(ANUA)]).toEqual([2, 5]);
  });
  it('último pedido con productos que ya no están, o dañado', () => {
    const b = abrir({ [ENVIO]: { abierto: null, ultimo: { fecha: 1780000000000, renglones: [[TOCOBO, 1], ['retirado', 2], [MADECA, 1]] } } });
    expect(b.ultimo()).toMatchObject({ unidades: 1, total: 64, faltan: 2 });
    expect(b.repetirUltimo().mensaje).toBe('Tu último pedido está en la bolsa, menos 2 productos que hoy no se pueden agregar.');
    for (const malo of ['x', '{"ultimo":5}', '{"ultimo":{"renglones":[]}}', `{"ultimo":{"fecha":"ayer","renglones":[["${TOCOBO}",1]]}}`]) {
      expect(abrir({ [ENVIO]: malo }).ultimo()).toBeNull();
      expect(TestBed.inject(BolsaBellezaService).repetirUltimo().ok).toBe(false);
    }
  });
});
