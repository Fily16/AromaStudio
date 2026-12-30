// @ts-expect-error El proyecto no trae los tipos de Node; esta prueba corre en Node.
import { existsSync } from 'node:fs';
import { TestBed } from '@angular/core/testing';
import TIENDA from '../../../../public/contenido/tienda.json';
import { ImagenEditable } from '../nucleo/modelos';
import { montar } from '../nucleo/pruebas.ayuda';
import { ENTERA, acercarEn, encajar, limitar, tope } from './acercar';
import { VisorFotosComponent } from './visor-fotos.component';

describe('ver la foto en grande: cuentas', () => {
  const celular = { ancho: 390, alto: 700 };
  it('entra completa y nunca pasa de sus píxeles', () => {
    expect(encajar({ ancho: 1000, alto: 1250 }, celular, 0)).toEqual({ ancho: 390, alto: 487.5 });
    expect(encajar({ ancho: 300, alto: 400 }, celular, 0)).toEqual({ ancho: 300, alto: 400 });
    expect(tope({ ancho: 1000, alto: 1250 }, { ancho: 390, alto: 487.5 })).toBeCloseTo(2.564, 3);
  });
  it('si acercar casi no la agranda, no se ofrece', () => {
    expect(tope({ ancho: 371, alto: 741 }, { ancho: 350, alto: 699 })).toBe(1);
  });
  it('al acercar, el punto tocado no se mueve; al arrastrar, no queda hueco', () => {
    expect(acercarEn(ENTERA, 2, 50, -30)).toEqual({ k: 2, x: -50, y: 30 });
    const base = { ancho: 390, alto: 487.5 };
    expect(limitar({ k: 2, x: 900, y: -900 }, base, celular, 2.5)).toEqual({ k: 2, x: 195, y: -137.5 });
    expect(limitar({ k: 9, x: 0, y: 0 }, base, celular, 2.5).k).toBe(2.5);
    expect(limitar({ k: 0.4, x: 30, y: 30 }, base, celular, 2.5)).toEqual(ENTERA);
  });
});

describe('ver la foto en grande: abrir y cerrar', () => {
  afterEach(() => TestBed.resetTestingModule());
  const f = (n: number): ImagenEditable => ({ src: `contenido/img/${n}-1000.webp`, alt: `Foto ${n}`, ancho: 1000, alto: 1000, anchos: [480, 1000] });
  const visor = (fotos: ImagenEditable[]) => {
    montar();
    const x = TestBed.createComponent(VisorFotosComponent), el: HTMLElement = x.nativeElement, cerradas: number[] = [];
    x.componentRef.setInput('fotos', fotos); x.componentInstance.cerrado.subscribe((i) => cerradas.push(i)); x.detectChanges();
    const toca = (nombre: string) => { el.querySelector<HTMLButtonElement>(`button[aria-label="${nombre}"]`)!.click(); x.detectChanges(); };
    return { x, el, cerradas, toca, abrir: (i: number) => { x.componentInstance.abrir(i); x.detectChanges(); }, abierto: () => el.querySelector('dialog')!.hasAttribute('open') };
  };
  const vuelta = () => new Promise((r) => setTimeout(r, 60));

  it('la foto grande no se pide hasta abrir, y es la mayor que hay', () => {
    const { el, abrir } = visor([f(1), f(2)]);
    expect(el.querySelector('img, source')).toBeNull();
    abrir(1);
    expect([el.querySelector('img')!.getAttribute('src'), el.querySelector('source')!.getAttribute('srcset'), el.querySelector('img')!.alt]).toEqual(['contenido/img/2-1000.webp', 'contenido/img/2-1000.avif', 'Foto 2']);
  });
  it('pasa de foto dando la vuelta y al cerrar dice cuál se veía', async () => {
    const { el, x, abrir, toca, cerradas, abierto } = visor([f(1), f(2), f(3)]), antes = history.state;
    abrir(0); toca('Foto anterior');
    expect(el.querySelector('img')!.alt).toBe('Foto 3');
    el.querySelector('dialog')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); x.detectChanges();
    expect(el.querySelector('img')!.alt).toBe('Foto 1');
    toca('Foto siguiente'); toca('Cerrar');
    expect([cerradas, abierto(), el.querySelector('img')]).toEqual([[1], false, null]);
    await vuelta();
    expect(history.state).toEqual(antes);
  });
  it('el botón atrás la cierra y el enrutador no se entera', async () => {
    const { x, abrir, cerradas, abierto } = visor([f(1)]), otro = vi.fn();
    window.addEventListener('popstate', otro);
    abrir(0);
    history.back(); await vuelta(); x.detectChanges();
    window.removeEventListener('popstate', otro);
    expect([cerradas, abierto(), otro.mock.calls.length]).toEqual([[0], false, 0]);
  });
  it('con una sola foto no hay flechas ni cuenta', () => {
    const { el, abrir } = visor([f(1)]); abrir(0);
    expect([...el.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Cerrar']);
  });
  it('si la grande falla, queda la que ya se veía', () => {
    const { el, x, abrir } = visor([{ src: 'a-blanco.webp', srcMovil: 'a.webp', alt: 'A', ancho: 400, alto: 900 }]); abrir(0);
    el.querySelector('img')!.dispatchEvent(new Event('error')); x.detectChanges();
    expect(el.querySelector('img')!.getAttribute('src')).toBe('a.webp');
  });
  it('cada perfume con foto propia tiene su copia grande', () => {
    expect(Object.keys(TIENDA.perfumes.recortes).filter((id) => !existsSync(`public/contenido/img/perfumes/${id}-blanco.webp`))).toEqual([]);
  });
});
