import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { montar } from '../../nucleo/pruebas.ayuda';
import { recomendar } from '../../nucleo/rutina.service';
import { aDireccion, armarCajones, distintos, enPie, leerDireccion, opcionesElegidas } from './guia';

describe('Mi rutina', () => {
  const datos = () => {
    montar({ productos: NEVER });
    const t = TestBed.inject(ContenidoService).tienda();
    return { preguntas: t.preguntasRutina, pasos: t.pasos, productos: TestBed.inject(CatalogoService).belleza() };
  };
  afterEach(() => TestBed.resetTestingModule());

  it('la dirección guarda y recupera las respuestas', () => {
    const { preguntas } = datos();
    const url = aDireccion(preguntas, { piel: 'grasa', objetivo: '' }, 2);
    expect(url).toEqual({ piel: 'grasa', objetivo: '-' });
    expect(leerDireccion(preguntas, (id) => url[id] ?? null)).toEqual({ respuestas: { piel: 'grasa', objetivo: '' }, indice: 2 });
  });
  it('una dirección manipulada vuelve a preguntar desde ahí', () => {
    const { preguntas } = datos();
    const url: Record<string, string> = { piel: '<script>', objetivo: 'calma', protector: 'barra' };
    expect(leerDireccion(preguntas, (id) => url[id] ?? null)).toEqual({ respuestas: {}, indice: 0 });
  });
  it('los envases van saliendo hasta quedar uno por paso, y son los del resultado', () => {
    const { preguntas, pasos, productos } = datos();
    const r = { piel: 'grasa', objetivo: 'brillo-poros', protector: 'mate' };
    const ver = (n: number) => enPie(productos, pasos, opcionesElegidas(preguntas.slice(0, n), r), n, 3);
    const [cero, uno, dos, tres] = [0, 1, 2, 3].map(ver);
    expect(cero.size).toBe(productos.length);
    expect(uno.size).toBeLessThan(cero.size);
    expect(dos.size).toBeLessThan(uno.size);
    expect(tres.size).toBe(4);
    const final = recomendar(productos, pasos, opcionesElegidas(preguntas, r)).map((p) => p.elegido!.producto.clave);
    expect([...tres]).toEqual(final);
  });
  it('cambiar un producto y «ya lo tengo» solo afectan su cajón', () => {
    const { preguntas, pasos, productos } = datos();
    const base = recomendar(productos, pasos, opcionesElegidas(preguntas, { piel: 'normal' }));
    const otra = base[1].alternativas[0].producto.clave;
    const c = armarCajones(base, { tratar: otra, hidratar: 'belleza:no-existe' }, new Set(['proteger']));
    expect(c[1].actual!.producto.clave).toBe(otra);
    expect(c[2].actual).toBe(base[2].elegido);
    expect(c.map((x) => x.tengo)).toEqual([false, false, false, true]);
  });
  it('reconoce dos rosas casi iguales', () => {
    expect([distintos('#F0929C', '#EC7F86'), distintos('#F0929C', '#C6DE2B')]).toEqual([false, true]);
  });
});
