import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, of } from 'rxjs';
import { BuscadorService } from './buscador.service';
import { CajaService } from './caja.service';
import { CatalogoService } from './catalogo.service';
import { ContenidoService } from './contenido.service';
import { ComparadorService, FavoritosService } from './favoritos.service';
import { GananciaService } from './ganancia.service';
import { RutinaService, recomendar } from './rutina.service';
import { montar, perfume } from './pruebas.ayuda';

const TOCOBO = 'tocobo-cica-cooling-sun-stick';
afterEach(() => { vi.useRealTimers(); TestBed.resetTestingModule(); });

describe('RutinaService', () => {
  const responder = (...ids: string[]) => {
    montar({ productos: NEVER });
    const r = TestBed.inject(RutinaService);
    ids.forEach((id) => r.responder(id));
    return r;
  };
  it('recomienda un producto por paso y cita la ficha tal cual', () => {
    const r = responder('grasa', 'brillo-poros', 'mate');
    expect(r.terminado()).toBe(true);
    expect(r.rutina().map((p) => p.paso.slug)).toEqual(['limpiar', 'tratar', 'hidratar', 'proteger']);
    for (const p of r.rutina()) {
      expect(p.elegido, p.paso.slug).not.toBeNull();
      for (const m of p.elegido!.motivos) if (m.cita) expect(p.elegido!.producto.belleza!.datos).toContain(m.cita);
    }
    const de = (s: string) => r.rutina().find((p) => p.paso.slug === s)!.elegido!.producto.belleza!.slug;
    expect(de('limpiar')).toBe('skin1004-poremizing-deep-cleansing-foam');
    expect(de('tratar')).toBe('skin1004-poremizing-clay-stick-mask');
    expect(['tocobo-cotton-soft-sun-stick', 'beautyofjoseon-matte-sun-stick']).toContain(de('proteger'));
  });
  it('nunca recomienda algo que la ficha dirige a otras pieles', () => {
    for (const piel of ['grasa', 'mixta', 'normal', 'seca', 'sensible']) {
      TestBed.resetTestingModule();
      for (const p of responder(piel).rutina()) {
        for (const x of [p.elegido, ...p.alternativas]) {
          const b = x?.producto.belleza;
          if (b?.piel.length) expect(b.piel.includes(piel) || b.piel.includes('todo tipo'), `${piel} ${b.slug}`).toBe(true);
        }
      }
    }
  });
  it('elige primero las fichas que sí indican esa piel, salvo que hayas pedido otro protector', () => {
    for (const piel of ['grasa', 'mixta', 'normal', 'seca', 'sensible']) for (const objetivo of ['brillo-poros', 'manchas', 'hidratacion', 'calma', 'firmeza', '']) {
      TestBed.resetTestingModule();
      const r = responder(piel, objetivo, 'igual'), productos = TestBed.inject(CatalogoService).belleza();
      for (const p of r.rutina().filter((x) => x.elegido)) {
        const hay = productos.some((v) => v.belleza!.paso === p.paso.slug && (v.belleza!.piel.includes(piel) || v.belleza!.piel.includes('todo tipo')));
        expect(p.elegido!.indicaPiel, `${piel} ${objetivo} ${p.paso.slug}`).toBe(hay);
        if (hay) expect(p.elegido!.motivos[0].tipo).toBe('piel');
      }
    }
    TestBed.resetTestingModule();
    const mate = responder('grasa', 'brillo-poros', 'mate').rutina()[3].elegido!;
    expect(mate.producto.belleza!.datos.join()).toMatch(/mate/i);
  });
  it('si ninguna ficha del paso sirve, lo dice en vez de inventar', () => {
    const limpiar = responder('sensible').rutina()[0];
    expect(limpiar.elegido).toBeNull();
    expect(limpiar.aviso).toContain('piel sensible');
  });
  it('con piel sensible, retinal y retinol nunca salen primero, y si aparecen se explica con la ficha', () => {
    for (const objetivo of ['brillo-poros', 'manchas', 'hidratacion', 'calma', 'firmeza', '']) {
      TestBed.resetTestingModule();
      const r = responder('sensible', objetivo);
      const todos = recomendar(TestBed.inject(CatalogoService).belleza(), TestBed.inject(ContenidoService).tienda().pasos,
        r.preguntas().flatMap((p) => p.opciones.filter((o) => o.id === r.respuestas()[p.id])), 99);
      let vistos = 0;
      for (const p of todos) {
        const fila = [p.elegido, ...p.alternativas].filter((x) => !!x);
        const fuerte = fila.map((x) => /retinal|retinol/.test(x.producto.belleza!.ingredientesSlugs.join()));
        expect(fuerte[0] ?? false, `${objetivo} ${p.paso.slug}`).toBe(false);
        expect(fuerte).toEqual([...fuerte].sort((a, b) => Number(a) - Number(b)));
        fila.filter((_, i) => fuerte[i]).forEach((x) => {
          vistos++;
          expect(x.motivos[0].texto).toMatch(/^Lleva retin(al|ol) y elegiste piel sensible/);
          expect(x.producto.belleza!.datos).toContain(x.motivos[0].cita);
        });
      }
      expect(vistos).toBe(2);
    }
    TestBed.resetTestingModule();
    expect(responder('seca', 'firmeza').rutina().flatMap((p) => p.elegido?.motivos ?? []).some((m) => m.tipo === 'cuidado')).toBe(false);
  });
  it('saltar, retroceder y reiniciar', () => {
    const r = responder('no-se');
    r.saltar(); r.saltar();
    expect(r.terminado()).toBe(true);
    expect(r.rutina().every((p) => p.elegido && !p.elegido.coincide && p.elegido.motivos.length === 1)).toBe(true);
    r.atras();
    expect(r.pregunta()!.id).toBe('protector');
    r.reiniciar();
    expect([r.indice(), Object.keys(r.respuestas()).length]).toEqual([0, 0]);
    expect(TestBed.inject(CajaService).agregarVarios(r.slugs()).ok).toBe(true);
    expect(TestBed.inject(CajaService).llenos()).toBe(4);
  });
  it('cada opción con palabras encuentra al menos una ficha', () => {
    montar();
    const c = TestBed.inject(ContenidoService), r = TestBed.inject(RutinaService);
    for (const q of c.tienda().preguntasRutina) for (const o of q.opciones.filter((x) => x.palabras)) {
      r.respuestas.set({ [q.id]: o.id });
      expect(r.rutina().some((p) => p.elegido?.coincide), o.id).toBe(true);
    }
  });
});

describe('GananciaService', () => {
  it('sin precio de venta no hay ganancia; con precio, sí', () => {
    montar();
    const g = TestBed.inject(GananciaService);
    g.elegirProducto(TOCOBO);
    expect(g.resumen()).toMatchObject({ inversion: 354, ingreso: null, ganancia: null, porcentaje: null, faltanPrecios: 1 });
    g.escribirPrecio(TOCOBO, '80');
    expect(g.resumen()).toMatchObject({ inversion: 354, ingreso: 480, ganancia: 126, porcentaje: 36 });
    g.tamanoElegido.set(12);
    expect(g.resumen()).toMatchObject({ inversion: 648, ingreso: 960, ganancia: 312 });
    expect(g.comparacion()).toEqual({ caja6: 21, caja12: 26 });
    g.escribirPrecio(TOCOBO, '40');
    expect(g.resumen().ganancia).toBe(-168); // se muestra la pérdida, no se esconde
    g.escribirPrecio(TOCOBO, 'abc');
    expect(g.resumen().ganancia).toBeNull();
  });
  it('con la caja del cliente pide el precio de cada producto', () => {
    montar();
    const g = TestBed.inject(GananciaService), c = TestBed.inject(CajaService);
    g.usarMiCaja();
    expect(g.resumen()).toMatchObject({ unidades: 0, inversion: 0, ganancia: null });
    c.agregar(TOCOBO, 4); c.agregar('beautyofjoseon-relief-sun', 2);
    g.escribirPrecio(TOCOBO, 75.5);
    expect(g.resumen()).toMatchObject({ inversion: 372, faltanPrecios: 1, ganancia: null });
    g.escribirPrecio('beautyofjoseon-relief-sun', 90);
    expect(g.resumen()).toMatchObject({ ingreso: 482, ganancia: 110, faltanPrecios: 0 });
  });
});

describe('Favoritos y comparador', () => {
  it('guarda favoritos y no los borra si el backend no respondió', () => {
    montar({ productos: NEVER });
    localStorage.setItem('nurevia_favoritos_v1', '["perfume:1","basura",3]');
    const f = TestBed.inject(FavoritosService);
    expect([f.total(), f.tiene('perfume:1')]).toEqual([0, true]);
    expect(f.alternar(`belleza:${TOCOBO}`)).toBe(true);
    expect(f.productos().map((v) => v.clave)).toEqual([`belleza:${TOCOBO}`]);
    expect(JSON.parse(localStorage.getItem('nurevia_favoritos_v1')!)).toEqual([`belleza:${TOCOBO}`, 'perfume:1']);
    expect(f.alternar(`belleza:${TOCOBO}`)).toBe(false);
  });
  it('compara hasta 3 y del mismo tipo', () => {
    montar({ productos: of([perfume(1)]) });
    const c = TestBed.inject(ComparadorService), cat = TestBed.inject(CatalogoService);
    const [a, b, d, e] = cat.belleza();
    expect(c.agregar(a).ok).toBe(true);
    expect([c.puedeComparar(), c.agregar(a).motivo, c.agregar(cat.perfumePorId(1)!).motivo]).toEqual([false, 'repetido', 'otro-tipo']);
    c.agregar(b); c.agregar(d);
    expect([c.lleno(), c.agregar(e).motivo, c.total()]).toEqual([true, 'tope', 3]);
    expect(c.filas()[0]).toEqual({ etiqueta: 'En caja de 6', valores: ['S/ 59', 'S/ 61', 'S/ 68'], distintos: true });
    expect(c.filas().find((f) => f.etiqueta === 'Tipo de piel')).toBeUndefined(); // ninguna ficha lo dice
    c.alternar(a);
    expect(c.total()).toBe(2);
    c.vaciar();
    expect(c.filas()).toEqual([]);
  });
});

describe('BuscadorService', () => {
  it('resultados y atajos al escribir; un solo evento Search al dejar de escribir', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    montar();
    const b = TestBed.inject(BuscadorService), app = TestBed.inject(ApplicationRef);
    const track = vi.fn(); (window as any).ttq = { track };
    b.escribir('n');
    expect([b.activo(), b.productos().length]).toEqual([false, 0]);
    for (const t of ['nia', 'niacin', 'niacinamida']) { b.escribir(t); app.tick(); vi.advanceTimersByTime(200); }
    expect(b.total()).toBe(7);
    expect(b.atajos()[0]).toMatchObject({ tipo: 'ingrediente', ruta: ['/ingrediente', 'niacinamida'], detalle: '7 productos' });
    vi.advanceTimersByTime(1000);
    expect(track.mock.calls).toEqual([['Search', { query: 'niacinamida', content_type: 'product' }]]);
    delete (window as any).ttq;
    b.escribir('qwerty');
    expect(b.sinResultados()).toBe(true);
  });
});
