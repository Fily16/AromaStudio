import { provideEnvironmentInitializer } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { trackContact } from '../../shared/whatsapp.util';
import { anotarPaso, iniciarCamino } from './camino';
import { eventoAgregar, eventoIniciarPedido, eventoPedidoCreado } from './eventos';

describe('Camino a la compra', () => {
  const real = environment.apiUrl;
  let salen: string[];
  let faro: ReturnType<typeof vi.fn>;
  const pasos = () => salen.map((u) => new URL(u).searchParams.get('paso'));

  beforeEach(() => {
    localStorage.clear(); sessionStorage.clear();
    sessionStorage.setItem('nurevia_camino_v1', '');
    environment.apiUrl = 'http://localhost:1/api';
    salen = [];
    faro = vi.fn((u: string) => { salen.push(u); return true; });
    Object.defineProperty(navigator, 'sendBeacon', { value: faro, configurable: true });
  });
  afterEach(() => {
    environment.apiUrl = real;
    delete (navigator as unknown as Record<string, unknown>)['sendBeacon'];
    vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear();
  });

  it('las rutas cuentan la visita y la ficha una sola vez; el panel no cuenta', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }]), provideEnvironmentInitializer(iniciarCamino)],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/admin');
    expect(salen).toEqual([]);
    for (const r of ['/', '/catalogo', '/belleza/x', '/producto/7', '/']) await router.navigateByUrl(r);
    expect(salen).toEqual(['http://localhost:1/api/funnel?paso=visita&equipo=pc', 'http://localhost:1/api/funnel?paso=producto&equipo=pc']);
  });

  it('abrir un pack cuenta como ver un producto; la lista de promociones, no', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }]), provideEnvironmentInitializer(iniciarCamino)] });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/promociones'); expect(pasos()).toEqual(['visita']);
    await router.navigateByUrl('/promocion/3'); expect(pasos()).toEqual(['visita', 'producto']);
  });

  it('bolsa, datos, pedido y WhatsApp salen de los eventos que ya existían, sin mandar qué ni cuánto', () => {
    eventoAgregar({ id: 'x', nombre: 'Secreto', precio: 64 }, 2);
    eventoIniciarPedido(128, 2);
    eventoPedidoCreado(128);
    trackContact();
    eventoPedidoCreado(128);
    expect(pasos()).toEqual(['visita', 'bolsa', 'datos', 'pedido', 'whatsapp']);
    expect(faro.mock.calls.every((c) => c.length === 1)).toBe(true);
  });

  it('con la bolsa de otra visita, llegar a los datos también cuenta la bolsa', () => {
    anotarPaso('datos');
    expect(pasos()).toEqual(['visita', 'bolsa', 'datos']);
  });

  it('no cuenta al dueño, ni pruebas ni robots contra el servidor de verdad', () => {
    localStorage.setItem('admin_token', 't'); anotarPaso('visita');
    localStorage.clear(); environment.apiUrl = real;
    anotarPaso('visita'); // localhost
    vi.stubGlobal('location', { hostname: 'x.vercel.app' }); anotarPaso('visita');
    vi.stubGlobal('location', { hostname: 'aromastudiope.com' });
    const agente = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Googlebot/2.1'); anotarPaso('visita');
    expect(salen).toEqual([]);
    agente.mockReturnValue('Mozilla/5.0 (Linux; Android 14) Mobile'); anotarPaso('visita');
    expect(salen).toEqual([`${real}/funnel?paso=visita&equipo=celular`]);
  });

  it('nunca rompe la página: sin sendBeacon, si lanza, o si no deja guardar; y lo que no salió se reintenta', () => {
    faro.mockImplementation(() => { throw new Error('bloqueado'); });
    expect(() => anotarPaso('visita')).not.toThrow();
    faro.mockReturnValue(false); anotarPaso('visita');
    delete (navigator as unknown as Record<string, unknown>)['sendBeacon'];
    expect(() => anotarPaso('visita')).not.toThrow();
    Object.defineProperty(navigator, 'sendBeacon', { value: faro, configurable: true });
    faro.mockReset(); faro.mockReturnValue(true);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('lleno'); });
    expect(() => anotarPaso('visita')).not.toThrow();
    expect(faro).toHaveBeenCalledTimes(1);
  });
});
