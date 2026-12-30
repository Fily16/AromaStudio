import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import BELLEZA from '../../../../public/contenido/belleza.json';
import CLIENTES from '../../../../public/contenido/clientes.json';
import TIENDA from '../../../../public/contenido/tienda.json';
import TIENDAS from '../../../../public/contenido/precios-tiendas.json';
import { cercanas, deLima, leerClientes } from '../nucleo/clientes.service';
import { ListadoCatalogo } from '../nucleo/catalogo.service';
import { rangoRegalo } from '../nucleo/filtros';
import { BolsaBellezaService } from '../nucleo/bolsa-belleza.service';
import { CondicionesService } from '../nucleo/condiciones.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService } from '../nucleo/envio.service';
import { compararTiendas, leerTiendas } from '../nucleo/mercado';
import { Palanca } from '../nucleo/modelos';
import { montar } from '../nucleo/pruebas.ayuda';
import { InicioComponent } from '../paginas/inicio/inicio.component';
import { RegaloService } from '../nucleo/regalo.service';
import { PielService } from '../nucleo/piel.service';
import { claveTiendas, conclusion, enOtrasTiendas, ventaja } from '../nucleo/tiendas';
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

  it('en lo publicable: clientesReales apagado y sin fotos ni opiniones simuladas', () => {
    expect([TIENDA.palancas.clientesReales, TIENDA.palancas.compararPrecio, CLIENTES]).toEqual([false, true, { fotos: [], opiniones: [] }]);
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

  it('comparar: a la vista la conclusión, el total y qué incluye; plegado, las tiendas, entre 6 y por medida', () => {
    const { el } = ver('tocobo-cotton-soft-sun-stick', ['compararPrecio']), c = el.querySelector('n-comparar-precio')!, caja = c.querySelector('details')!, d = limpio(caja);
    expect(caja.open).toBe(false);
    expect([...c.querySelectorAll('section > p')].map(limpio)).toEqual(['En otras tiendas suele costar S/ 74 sin envío; aquí, S/ 66.', 'Aquí, con envío: de S/ 81 a S/ 96 en Lima, S/ 86 a provincia.', expect.stringMatching(/^Original o te devolvemos tu dinero\. En Lima pagas al recibir y llega en .+\. Te damos boleta\.$/)]);
    for (const x of ['Ver los 16 avisos', 'Falabella (10 avisos)', 'El más bajo cobra S/ 68.90 y el más alto, S/ 105.90', '16 avisos del mismo producto, vistos el 29/12/2026', '10 no dicen el tamaño', 'S/ 61 cada uno', 'Ahorran S/ 5 cada una, S/ 30 en total.', 'en Lima el envío les sale gratis', 'por 10 g']) expect(d).toContain(x);
  });
  it('con destino, la cuenta va en su tarjeta y no se repite', () => {
    const { el } = ver('tocobo-cotton-soft-sun-stick', ['compararPrecio'], 'Miraflores');
    expect([limpio(el.querySelector('n-destino .total')), limpio(el.querySelector('n-comparar-precio')).includes('Aquí, con envío')]).toEqual(['Total puesto en tu casaS/ 66 + S/ 15 = S/ 81', false]);
  });
  it('en las listas: elegir destino en un renglón y, en cada tarjeta, su total', () => {
    const { el } = ver('', [], 'Miraflores', InicioComponent); expect([limpio(el.querySelector('n-confianza')), el.querySelector('.hoy p')]).toEqual(['', null]);
    TestBed.resetTestingModule();
    const g = ver('', ['compararPrecio'], '', InicioComponent).el; expect([g.querySelector('n-confianza option')!.textContent, g.querySelector('.hoy p')]).toEqual(['Elige destino', null]);
    TestBed.resetTestingModule();
    const h = ver('', ['compararPrecio'], 'provincia', InicioComponent).el.querySelector('n-tarjeta .hoy')!, n = +/S\/ (\d+)/.exec(limpio(h.querySelector('strong')))![1];
    expect(limpio(h.querySelector('p'))).toBe(`S/ ${n + 20} con envío`);
  });
  it('destinoSimple: en las listas no hay nada que elegir; con destino, cada tarjeta dice el total y a dónde', () => {
    const g = ver('', ['compararPrecio', 'destinoSimple'], '', InicioComponent).el; expect([g.querySelector('n-confianza select, .productos select'), g.querySelector('.hoy p')]).toEqual([null, null]);
    TestBed.resetTestingModule();
    const h = ver('', ['compararPrecio', 'destinoSimple'], 'provincia', InicioComponent).el.querySelector('n-tarjeta .hoy p'); expect(limpio(h)).toMatch(/^S\/ \d+ con envío a provincia$/);
    TestBed.resetTestingModule(); montar(); prender('destinoSimple'); const e = TestBed.inject(EnvioService);
    expect(e.enLista().replace(/\s/g, ' ')).toBe('Envío: Lima desde S/ 15, 1 a 2 días. Provincia S/ 20, 2 a 5 días.');
    e.elegir('Los Olivos'); expect(e.enLista().replace(/\s/g, ' ')).toBe('Los Olivos: envío S/ 18, 1 a 2 días.');
  });
  it('con la bolsa ya en envío gratis, la tarjeta lo dice; lo que es por encargo no suma', () => {
    ver('', ['compararPrecio'], 'Miraflores', InicioComponent);
    const c = TestBed.inject(CondicionesService), v = { belleza: {}, estado: 'disponible' } as never;
    expect([c.puesto(v, 66), c.puesto({ belleza: null, estado: 'encargo' } as never, 90), c.puesto(v, null)].map((x) => x.replace(/\s/g, ' '))).toEqual(['S/ 81 con envío', '', '']);
    TestBed.inject(BolsaBellezaService).agregar('tocobo-cotton-soft-sun-stick', 3); expect(c.puesto(v, 66)).toBe('Envío gratis');
  });
  it('cada ficha dice lo suyo: parecido, pocos avisos y donde afuera suele costar menos', () => {
    const dice = (slug: string) => { TestBed.resetTestingModule(); const { el } = ver(slug, ['compararPrecio']); return [limpio(el.querySelector('n-otras-tiendas')), limpio(el.querySelector('n-comparar-precio .dice')), !!el.querySelector('n-comparar-precio .destaca')]; };
    expect(dice('skin1004-hyalu-cica-sun-serum')).toEqual(['Está al precio de otras tiendas: suele costar S/ 85 sin envío. Ver los 24 avisos', 'Está al precio de otras tiendas: suele costar S/ 85 sin envío.', true]);
    expect(dice('beautyofjoseon-relief-sun')).toEqual(['Vimos 4 avisos en otras tiendas: de S/ 80 a S/ 94.90, sin envío; aquí, S/ 74. Ver los 4 avisos', 'Vimos 4 avisos en otras tiendas: de S/ 80 a S/ 94.90, sin envío; aquí, S/ 74.', true]);
    // Donde afuera suele costar menos: sin titular, con el rango y todos los avisos a un toque.
    for (const [slug, n, rango] of [['beautyofjoseon-rice-milk', 6, 'S/ 90 a S/ 115'], ['skin1004-light-cleansing-oil', 25, 'S/ 69 a S/ 130'], ['skin1004-tone-brightening-ampoule', 26, 'S/ 70.49 a S/ 145']] as const)
      expect(dice(slug)).toEqual([`Ver ${n} avisos de otras tiendas`, `En otras tiendas va de ${rango}, sin envío.`, false]);
  });
  it('perfumes: solo en stock, con el mismo número y tamaño', () => {
    const v = (id: number, ml: number, estado: string, valor: number) => ({ belleza: null, perfume: { id, ml }, estado, precio: { valor } }) as never, r = enOtrasTiendas(v(529, 100, 'inmediata', 111), HOY)!;
    expect([r.clase, r.mediana, r.avisos, r.de, r.fecha, conclusion(r, 111)[0]]).toEqual(['menos', 169, 11, 105.9, '30/12/2026', 'comparar_dice_menos']);
    expect([enOtrasTiendas(v(529, 50, 'inmediata', 111), HOY), enOtrasTiendas(v(529, 100, 'encargo', 90), HOY), enOtrasTiendas(v(2304, 100, 'inmediata', 135), HOY), claveTiendas({ belleza: null, perfume: null })]).toEqual([null, null, null, '']);
    expect([[513, 100, 112], [2307, 100, 134], [152, 105, 138], [1603, 100, 141], [1624, 100, 177]].map(([id, ml, p]) => enOtrasTiendas(v(id, ml, 'inmediata', p), HOY)!.clase)).toEqual(Array(5).fill('menos'));
    vi.useFakeTimers({ now: HOY, toFake: ['Date'] }); expect([ventaja(v(529, 100, 'inmediata', 111)).toFixed(2), ventaja(v(529, 100, 'inmediata', 200)), ventaja(v(1, 1, 'inmediata', 9))]).toEqual(['0.34', 0, 0]); vi.useRealTimers();
  });
  it('regla: 1 a 4 avisos se cuentan sin decir «suele costar»; el envío de afuera, solo si consta', () => {
    const t = (...avisos: unknown[][]) => leerTiendas({ fecha: '2026-12-29', productos: [{ slug: 'x', avisos }] }), r = (precio: number, ...a: unknown[][]) => compararTiendas(t(...a), 'x', precio, HOY), clave = (precio: number, ...a: unknown[][]) => conclusion(r(precio, ...a)!, precio)[0];
    expect([clave(70, ['A', 80, 1]), clave(80, ['A', 80, 1]), clave(70, ['A', 80, 1], ['', 90, 0]), clave(85, ['A', 80, 1], ['', 90, 0])]).toEqual(['comparar_dice_uno_mas', 'comparar_dice_uno', 'comparar_dice_pocos_mas', 'comparar_dice_pocos']);
    // 5 avisos, pero los que dicen el tamaño cobran menos que nosotros: no se dice «suele costar».
    expect(clave(80, ['A', 70, 1], ['B', 90, 0], ['C', 91, 0], ['D', 92, 0], ['E', 93, 0])).toBe('comparar_dice_rango');
    expect(r(70, ['A', 80, 1, 10, '2 días'], ['', 75, 1, 0], ['B', 60, 1], ['C', 61, 1, null])!.puestos).toEqual([{ nombre: '', precio: 75, envio: 0, plazo: '' }, { nombre: 'A', precio: 80, envio: 10, plazo: '2 días' }]);
    expect([t(['A', 80, 1, -3]), t(['A', 0, 1]), t([1, 80, 1])].map((x) => x.productos.length)).toEqual([0, 0, 0]);
    expect([r(0, ['A', 80, 1]), compararTiendas(t(['A', 80, 1]), 'otro', 70, HOY)]).toEqual([null, null]);
  });
  it('precios-tiendas.json: cada ficha de belleza con precio dice algo, y caduca a los 45 días', () => {
    const t = leerTiendas(TIENDAS), textos = TIENDA.textos as Record<string, string>; expect(t.productos.length).toBe(TIENDAS.productos.length);
    for (const b of BELLEZA.productos.filter((x) => x.precios.unidad)) {
      const r = compararTiendas(t, b.slug, b.precios.unidad, HOY); expect([b.slug, !!r, !!r && !!textos[conclusion(r, b.precios.unidad)[0]]]).toEqual([b.slug, true, true]);
      expect(compararTiendas(t, b.slug, b.precios.unidad, new Date('2027-02-14T12:00:00-05:00'))).toBeNull();
    }
    expect([leerTiendas(null), leerTiendas({ fecha: '29/12', productos: [] })].map((x) => x.productos.length)).toEqual([0, 0]);
  });
  it('ayudaElegir: no sale a quien compra un regalo, y vuelve si elige una piel', () => {
    const hay = () => { f.detectChanges(); return !!limpio((f.nativeElement as HTMLElement).querySelector('n-para-empezar')); };
    montar(); prender('ayudaElegir'); const f = TestBed.createComponent(InicioComponent), r = TestBed.inject(RegaloService);
    expect(hay()).toBe(true); r.busca.set(true); expect(hay()).toBe(false);
    TestBed.inject(PielService).elegir('grasa'); expect(hay()).toBe(true); r.es.set(true); expect(hay()).toBe(false); r.terminar(); expect(hay()).toBe(true);
  });

  it('vuelta3: donde afuera cobran menos no se compara; queda el total y qué incluye, sin hablar de precio', () => {
    const v = (slug: string, ...p: Palanca[]) => { TestBed.resetTestingModule(); const { el } = ver(slug, ['compararPrecio', ...p]); return [limpio(el.querySelector('n-otras-tiendas')), limpio(el.querySelector('n-comparar-precio'))]; };
    for (const slug of ['centellian24-madeca-cream-time-reverse', 'beautyofjoseon-rice-milk', 'dralthea-345-relief-cream', 'skin1004-light-cleansing-oil', 'anua-niacinamide-txa-serum', 'skin1004-tone-brightening-ampoule', 'beautyofjoseon-dynasty-cream', 'medicube-pdrn-collagen-capsule-cream']) {
      const [junto, bloque] = v(slug, 'vuelta3');
      expect([slug, junto]).toEqual([slug, '']); expect(bloque).toMatch(/^Qué incluye comprar aquí ?Aquí, con envío: de S\/ \d+ a S\/ \d+ en Lima, S\/ \d+ a provincia\. ?Original/); expect(bloque).not.toMatch(/tienda|aviso|precio|barat/i);
    }
    for (const slug of ['tocobo-cotton-soft-sun-stick', 'beautyofjoseon-relief-sun', 'skin1004-hyalu-cica-sun-serum']) { const con = v(slug, 'vuelta3'), sin = v(slug); expect([con[0], con[1].replace(' Solo comparamos donde nuestro precio es parecido o menor.', '')]).toEqual(sin); }
    prender('vuelta3'); expect(TestBed.inject(ContenidoService).t('comparar_ayuda')).toContain('puede haber tiendas más baratas');
  });
  it('vuelta3: para un regalo sin saber la piel, primero lo que sirve a todas y al final lo que lleva retinol', () => {
    montar(); const r = TestBed.inject(RegaloService), l = TestBed.runInInjectionContext(() => new ListadoCatalogo()), orden = () => l.resultados().map((x) => rangoRegalo(x.belleza!));
    l.base.set({ categorias: ['cremas'] }); const antes = l.resultados().map((x) => x.clave);
    r.vioPerfumes.set(true); expect(l.resultados().map((x) => x.clave)).toEqual(antes);
    prender('vuelta3'); expect(orden()).toEqual([...orden()].sort()); expect([orden()[0], l.resultados().at(-1)!.belleza!.slug]).toEqual([0, 'centellian24-madeca-cream-time-reverse']);
    l.filtros.update((f) => ({ ...f, orden: 'precio-asc' })); expect(l.regaloPrimero()).toBe(false);
    l.filtros.update((f) => ({ ...f, orden: 'relevancia' })); TestBed.inject(PielService).elegir('seca'); expect(l.regaloPrimero()).toBe(false);
  });
  it('vuelta3: la ficha con retinol lo dice a quien regala, y no a los demás', () => {
    const { el } = ver('centellian24-madeca-cream-time-reverse', ['vuelta3']); expect(el.querySelector('.regala')).toBeNull();
    TestBed.resetTestingModule(); montar({ providers: [{ provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ slug: 'centellian24-madeca-cream-time-reverse' })), snapshot: {} } }] }); prender('vuelta3'); TestBed.inject(RegaloService).es.set(true);
    const f = TestBed.createComponent(ProductoBellezaComponent); f.detectChanges(); expect(limpio((f.nativeElement as HTMLElement).querySelector('.regala'))).toContain('mejor uno para todo tipo de piel');
  });
});
