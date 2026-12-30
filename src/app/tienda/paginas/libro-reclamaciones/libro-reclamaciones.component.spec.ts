import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { montar } from '../../nucleo/pruebas.ayuda';
import { LibroReclamacionesComponent } from './libro-reclamaciones.component';
import { PROVEEDOR } from './proveedor';

describe('Libro de Reclamaciones', () => {
  afterEach(() => TestBed.resetTestingModule());

  const abrir = () => {
    const { http } = montar();
    window.scrollTo = () => {};
    const f = TestBed.createComponent(LibroReclamacionesComponent), el: HTMLElement = f.nativeElement;
    document.body.append(el);
    TestBed.tick();
    const campo = (n: string) => el.querySelector<HTMLInputElement>(`[name="${n}"]`)!;
    const poner = (v: Record<string, string>) => { for (const [k, x] of Object.entries(v)) campo(k).value = x; };
    const marcar = (selector: string) => { el.querySelector<HTMLInputElement>(selector)!.click(); TestBed.tick(); };
    const enviar = () => { el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true })); TestBed.tick(); };
    const pedido = () => http.expectOne((r) => r.url.endsWith('/claims'));
    const nada = () => http.expectNone((r) => r.url.endsWith('/claims'));
    const minimo = () => { poner({ consumerName: 'Ana Prueba', documentNumber: '70000001', email: 'ana@x.pe', detail: 'Llegó roto' }); marcar('[name="conformity"]'); };
    return { el, campo, poner, marcar, enviar, pedido, nada, minimo, alerta: () => [...el.querySelectorAll('.alerta, .mal')].map((x) => x.textContent!.trim()).join('') };
  };

  it('dice quién vende y en qué se diferencian reclamo y queja; el domicilio vacío no se ve', () => {
    const { el } = abrir(), t = el.textContent!;
    for (const x of [PROVEEDOR.nombre, PROVEEDOR.ruc, '15 días hábiles', 'INDECOPI', 'No estás conforme con el producto', 'No estás conforme con la atención']) expect(t).toContain(x);
    if (!PROVEEDOR.domicilio) expect(el.querySelector('.quien')!.textContent!.trim()).toBe(`Proveedor: ${PROVEEDOR.nombre} (Nurevia), RUC ${PROVEEDOR.ruc}.`);
    expect(TestBed.inject(Title).getTitle()).toBe('Libro de Reclamaciones | Nurevia');
  });

  it('sin un dato obligatorio no envía, lo dice y lleva a ese campo', () => {
    const { campo, poner, marcar, enviar, nada, alerta } = abrir();
    const falta = (nombre: string) => { enviar(); nada(); expect(document.activeElement).toBe(campo(nombre)); expect(alerta()).not.toBe(''); expect(campo(nombre).closest('label')!.querySelector('.mal')!.textContent).toBe(alerta()); };
    falta('consumerName'); poner({ consumerName: 'Ana', documentNumber: '123' });
    falta('documentNumber'); poner({ documentNumber: '7000 0001', email: 'ana@x' });
    falta('email'); marcar('[value="CARTA"]'); poner({ email: '' });
    falta('address'); poner({ address: 'Calle 1' });
    falta('detail'); poner({ detail: 'Algo' });
    falta('conformity'); marcar('[name="conformity"]'); marcar('[name="minor"]');
    falta('guardianName'); poner({ guardianName: 'Mamá' });
    falta('guardianPhone');
  });

  it('registra y muestra la hoja con su número, lista para imprimir', () => {
    const { el, poner, minimo, enviar, pedido, marcar } = abrir();
    minimo(); poner({ amountPen: '64,5' }); marcar('[value="QUEJA"]');
    enviar();
    const r = pedido();
    expect(r.request.body).toMatchObject({ type: 'QUEJA', consumerName: 'Ana Prueba', documentType: 'DNI', amountPen: 64.5, responseChannel: 'CORREO', minor: false, conformity: true, requestKey: expect.stringMatching(/^[a-f0-9]{32}$/) });
    r.flush({ code: '000000007-2026', createdAt: '2026-12-29T15:00:00Z' });
    TestBed.tick();
    const t = el.textContent!;
    for (const x of ['N° 000000007-2026', 'tu queja', 'Ana Prueba', 'Llegó roto', 'copia a ana@x.pe', PROVEEDOR.ruc]) expect(t).toContain(x);
    const imprimir = vi.fn(); window.print = imprimir;
    [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('Imprimir'))!.click();
    expect(imprimir).toHaveBeenCalledOnce();
    expect(Object.keys(localStorage).some((k) => localStorage.getItem(k)?.includes('Ana Prueba'))).toBe(false);
  });

  it('si el servidor no responde conserva lo escrito; reintentar usa la misma clave y cambiar algo, otra', () => {
    const { el, campo, poner, minimo, enviar, pedido, alerta } = abrir();
    minimo(); enviar();
    let r = pedido(); const clave = r.request.body.requestKey;
    r.flush(null, { status: 503, statusText: 'x' }); TestBed.tick();
    expect(alerta()).toContain('sigue aquí');
    expect(el.querySelector<HTMLAnchorElement>('.alerta a')!.href).toContain('wa.me/51933134699');
    expect(campo('detail').value).toBe('Llegó roto');
    enviar(); r = pedido(); expect(r.request.body.requestKey).toBe(clave);
    r.flush({ message: 'El DNI tiene 8 números.', field: 'documentNumber' }, { status: 400, statusText: 'x' }); TestBed.tick();
    expect([alerta(), document.activeElement]).toEqual(['El DNI tiene 8 números.', campo('documentNumber')]);
    poner({ detail: 'Llegó roto y tarde' }); enviar();
    expect(pedido().request.body.requestKey).not.toBe(clave);
  });
});
