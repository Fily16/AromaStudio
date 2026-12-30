import { despejar } from './despejar';

describe('despejar: lo que se acaba de tocar no queda debajo de la barra de compra', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });
  const probar = (bottom: number, dentro = false) => {
    vi.useFakeTimers(); const subir = vi.fn(); vi.stubGlobal('scrollBy', subir); vi.stubGlobal('matchMedia', () => ({ matches: true }));
    document.body.innerHTML = '<n-barra-compra data-visible></n-barra-compra><i></i>';
    const barra = document.querySelector<HTMLElement>('n-barra-compra')!, i = document.querySelector('i')!;
    Object.defineProperty(barra, 'offsetHeight', { value: 80 });
    if (dentro) barra.append(i);
    i.getBoundingClientRect = () => ({ top: bottom - 44, bottom, height: 44 }) as DOMRect;
    despejar(i); vi.runAllTimers();
    return subir.mock.calls[0]?.[0].top;
  };
  it('sube solo lo que falta, y nada si ya se ve o si el toque fue en la propia barra', () => {
    expect([probar(innerHeight - 10), probar(300), probar(innerHeight - 10, true)]).toEqual([82, undefined, undefined]);
  });
});
