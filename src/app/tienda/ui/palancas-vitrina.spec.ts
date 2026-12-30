import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import BELLEZA from '../../../../public/contenido/belleza.json';
import CLIENTES from '../../../../public/contenido/clientes.json';
import MERCADO from '../../../../public/contenido/precios-mercado.json';
import TIENDA from '../../../../public/contenido/tienda.json';
import TIENDAS from '../../../../public/contenido/precios-tiendas.json';
import { cercanas, deLima, leerClientes } from '../nucleo/clientes.service';
import { BolsaBellezaService } from '../nucleo/bolsa-belleza.service';
import { CondicionesService } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService } from '../nucleo/envio.service';
import { compararTiendas, leerTiendas, mediana } from '../nucleo/mercado';
import { Palanca } from '../nucleo/modelos';
import { montar } from '../nucleo/pruebas.ayuda';
import { InicioComponent } from '../paginas/inicio/inicio.component';
import { ProductoBellezaComponent } from '../paginas/producto-belleza/producto-belleza.component';

const HOY = new Date('2026-12-30T12:00:00-05:00'), limpio = (e: Element | null) => (e?.textContent ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
const EJEMPLO = {
  fotos: [{ ruta: 'a.webp', producto: 'tocobo-cotton-soft-sun-stick', ciudad: 'Miraflores' }, { ruta: 'b.webp', producto: 'skin1004-hyalu-cica-sun-serum', ciudad: 'Arequipa' }, { ruta: 'c.webp', producto: 'x' }],
  opiniones: [{ nombre: 'Ana', ciudad: 'Surco', producto: '', estrellas: 5, texto: 'Uno' }, { nombre: 'Rosa', ciudad: 'Cusco', producto: '', estrellas: 4, texto: 'Dos' }, { nombre: 'Sin nota', ciudad: 'Ica', texto: 'x' }],
};
const prender = (...p: Palanca[]) => TestBed.inject(ContenidoService)['cruda'].update((t) => ({ ...t, palancas: { ...t.palancas, ...Object.fromEntries(p.map((x) => [x, true])) } }));
const ver = (slug: string, palancas: Palanca[], destino = '', de: typeof ProductoBellezaComponent | typeof InicioComponent = ProductoBellezaComponent) => {
  const { http } = montar({ providers: [{ provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ slug })), snapshot: {} } }] });
  prender(...palancas); if (destino) TestBed.inject(EnvioService).elegir(destino);
  const f = TestBed.createComponent<unknown>(de as never); f.detectChanges();
  const pide = http.match('contenido/clientes.json'); pide.forEach((r) => r.flush(EJEMPLO)); f.detectChanges();
  return { el: f.nativeElement as HTMLElement, pide: pide.length };
};

describe('interruptores clientesReales y compararPrecio', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('en lo publicable: apagados y sin fotos ni opiniones', () => {
    expect([TIENDA.palancas.clientesReales, TIENDA.palancas.compararPrecio, CLIENTES]).toEqual([false, false, { fotos: [], opiniones: [] }]);
  });
  it('apagados: no se pinta ni se pide nada, y el renglón de otras tiendas sigue como estaba', () => {
    const { el, pide } = ver('tocobo-cotton-soft-sun-stick', [], 'Miraflores');
    expect([pide, ...['n-clientes', 'n-comparar-precio'].map((s) => limpio(el.querySelector(s)))]).toEqual([0, '', '']);
    expect([limpio(el.querySelector('n-destino .total')), limpio(el.querySelector('n-otras-tiendas a'))]).toEqual(['Total de 1 unidad con envíoS/ 81', '16 avisos vistos el 29/12/2026']);
  });

  it('clientes: lo incompleto no sale; primero el mismo producto y quien vive como él', () => {
    const c = leerClientes(EJEMPLO); expect([c.fotos.length, c.opiniones.length, leerClientes(null)]).toEqual([2, 2, { fotos: [], opiniones: [] }]);
    expect(['Lima', 'Surco', 'Miraflores', 'Callao', 'Arequipa', 'Cusco'].map(deLima)).toEqual([true, true, true, true, false, false]);
    expect(cercanas(c.fotos, 'tocobo-cotton-soft-sun-stick', false).map((x) => x.ruta)).toEqual(['a.webp', 'b.webp']);
    expect([cercanas(c.fotos, '', false)[0].ruta, cercanas(c.fotos, '', null)[0].ruta]).toEqual(['b.webp', 'a.webp']);
  });
  it('clientes en portada y ficha', () => {
    const p = ver('', ['clientesReales'], '', InicioComponent).el.querySelector('n-clientes')!;
    expect([limpio(p.querySelector('h2')), p.querySelectorAll('.fotos img').length, p.querySelectorAll('.dicen li').length]).toEqual(['Pedidos que ya llegaron', 2, 2]);
    TestBed.resetTestingModule();
    const f = ver('tocobo-cotton-soft-sun-stick', ['clientesReales'], 'provincia').el.querySelector('n-clientes')!;
    expect([f.querySelector('img')!.alt, limpio(f.querySelector('.dicen li'))]).toEqual(['Pedido recibido en Miraflores', 'Rosa, CuscoDos']);
  });

  it('comparar: la cuenta completa, entre 6, por cantidad y las tiendas con su fecha', () => {
    const { el } = ver('tocobo-cotton-soft-sun-stick', ['compararPrecio']), d = limpio(el.querySelector('n-comparar-precio'));
    for (const x of ['En Lima: S/ 66 + S/ 15 de envío = S/ 81. En los distritos más alejados, hasta S/ 96.', 'S/ 66 + S/ 20 = S/ 86', 'S/ 61 cada uno', 'Ahorran S/ 5 cada una, S/ 30 en total.', 'en Lima el envío les sale gratis', 'por 10 g', 'Falabella (10 avisos)', '16 avisos del mismo producto, vistos el 29/12/2026', 'Original o te devolvemos tu dinero']) expect(d).toContain(x);
  });
  it('con destino, la cuenta va en su tarjeta y no se repite', () => {
    const { el } = ver('tocobo-cotton-soft-sun-stick', ['compararPrecio'], 'Miraflores');
    expect([limpio(el.querySelector('n-destino .total')), limpio(el.querySelector('n-comparar-precio')).includes('Puesto en tu casa')]).toEqual(['Total puesto en tu casaS/ 66 + S/ 15 = S/ 81', false]);
  });
  it('en las listas: elegir destino en un renglón y, en cada tarjeta, su total', () => {
    const { el } = ver('', [], 'Miraflores', InicioComponent); expect([limpio(el.querySelector('n-confianza')), el.querySelector('.hoy p')]).toEqual(['', null]);
    TestBed.resetTestingModule();
    const g = ver('', ['compararPrecio'], '', InicioComponent).el; expect([g.querySelector('n-confianza option')!.textContent, g.querySelector('.hoy p')]).toEqual(['Elige destino', null]);
    TestBed.resetTestingModule();
    const h = ver('', ['compararPrecio'], 'provincia', InicioComponent).el.querySelector('n-tarjeta .hoy')!, n = +/S\/ (\d+)/.exec(limpio(h.querySelector('strong')))![1];
    expect(limpio(h.querySelector('p'))).toBe(`S/ ${n + 20} con envío`);
  });
  it('con la bolsa ya en envío gratis, la tarjeta lo dice; lo que es por encargo no suma', () => {
    ver('', ['compararPrecio'], 'Miraflores', InicioComponent);
    const c = TestBed.inject(CondicionesService), v = { belleza: {}, estado: 'disponible' } as never;
    expect([c.puesto(v, 66), c.puesto({ belleza: null, estado: 'encargo' } as never, 90), c.puesto(v, null)].map((x) => x.replace(/\s/g, ' '))).toEqual(['S/ 81 con envío', '', '']);
    TestBed.inject(BolsaBellezaService).agregar('tocobo-cotton-soft-sun-stick', 3); expect(c.puesto(v, 66)).toBe('Envío gratis');
  });
  it('parecido se dice; más caro no se compara y queda qué incluye comprar aquí', () => {
    expect(limpio(ver('skin1004-hyalu-cica-sun-serum', ['compararPrecio']).el.querySelector('n-otras-tiendas'))).toContain('suele costar S/ 85 sin envío, parecido a nuestro precio');
    TestBed.resetTestingModule();
    const { el } = ver('skin1004-light-cleansing-oil', ['compararPrecio']);
    expect([limpio(el.querySelector('n-otras-tiendas')), limpio(el.querySelector('n-comparar-precio')).includes('En otras tiendas'), limpio(el.querySelector('n-comparar-precio')).includes('Comprar aquí incluye')]).toEqual(['', false, true]);
  });
  it('precios-tiendas.json: todo lo que trae se puede decir hoy, caduca y es el mismo dato que precios-mercado.json', () => {
    const t = leerTiendas(TIENDAS); expect(t.productos.length).toBe(TIENDAS.productos.length);
    for (const p of t.productos) {
      const precio = BELLEZA.productos.find((b) => b.slug === p.slug)!.precios.unidad, r = compararTiendas(t, p.slug, precio, HOY), m = MERCADO.productos.find((x) => x.slug === p.slug);
      expect([p.slug, !!r, r?.parecido]).toEqual([p.slug, true, !m]);
      expect(compararTiendas(t, p.slug, precio, new Date('2027-02-13T12:00:00-05:00'))).toBeNull();
      expect(compararTiendas(t, p.slug, mediana(p.avisos.map((a) => a[1])) * 1.05, HOY)).toBeNull();
      if (m) expect([...m.precios].sort((a, b) => a - b)).toEqual(p.avisos.map((a) => a[1]).sort((a, b) => a - b));
    }
    expect([leerTiendas(null), leerTiendas({ fecha: '29/12', productos: [] })].map((x) => x.productos.length)).toEqual([0, 0]);
  });
});
