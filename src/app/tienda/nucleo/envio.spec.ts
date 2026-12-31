import { TestBed } from '@angular/core/testing';
import BELLEZA from '../../../../public/contenido/belleza.json';
import ENVIOS from '../../../../public/contenido/envios.json';
import TIENDA from '../../../../public/contenido/tienda.json';
import { DISTRITOS_LIMA } from '../../data/distritos-lima';
import { ConfianzaComponent, DestinoComponent } from '../ui/destino.component';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { ContenidoService } from './contenido.service';
import { leerCostos } from './costos-envio';
import { EnvioService, PROVINCIA } from './envio.service';
import { PedidoStore } from './pedido.store';
import { montar, precioFijo } from './pruebas.ayuda';
import { leerTienda } from './validar-contenido';

const SOL = 'tocobo-cica-cooling-sun-stick';
const textos = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(textos) : []);

describe('costo de envío', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('cada distrito está en un solo rango o dice que se confirma, y los rangos cubren lo publicado por otros', () => {
    const puestos = ENVIOS.rangos.flatMap((r) => r.distritos), { distritos } = leerCostos({ ...ENVIOS, precioFijo: false });
    // El precio fijo es el tope del rango: la tienda no pierde.
    expect(ENVIOS.rangos.map((r) => [r.precio, r.precio === r.hasta])).toEqual([[15, true], [18, true], [30, true]]);
    expect([new Set(puestos).size, puestos.filter((d) => !DISTRITOS_LIMA.includes(d))]).toEqual([puestos.length, []]);
    expect(DISTRITOS_LIMA.filter((d) => !distritos.has(d))).toEqual(['Ancón', 'Cieneguilla', 'Pucusana', 'Punta Hermosa', 'Punta Negra', 'San Bartolo', 'Santa María del Mar']);
    const publicado: [string, number][] = [['Lince', 10], ['San Juan de Lurigancho', 10], ['Callao', 12], ['Chorrillos', 12], ['Chorrillos', 15], ['Villa El Salvador', 12], ['Carabayllo', 14],
      ['La Punta', 14], ['Lurigancho', 16], ['Santa Rosa', 16], ['Chaclacayo', 18], ['Mi Perú', 18], ['Pachacámac', 16], ['Lurín', 16], ['Lurín', 30]];
    for (const [d, n] of publicado) { const c = distritos.get(d)!; expect([d, c.desde <= n && n <= c.hasta]).toEqual([d, true]); }
  });
  it('los textos no llevan montos escritos a mano: salen de envios.json, con precio fijo o con rangos', () => {
    expect(textos(TIENDA).filter((x) => /inDrive|Shalom|env[ií]o/i.test(x) && /S\/ ?\d/.test(x))).toEqual([]);
    montar(); const c = TestBed.inject(ContenidoService);
    const dice = () => { const t = textos(c.tienda()); expect(t.filter((x) => /\{envio_/.test(x))).toEqual([]); return [c.t('envio'), c.t('envio_corto'), c.t('envio_gratis_regla'), t.filter((x) => x.startsWith('Lima y Callao: por inDrive')), c.seccion('bolsa', 'datos').textos['cobro']]; };
    const cobro = (x: string) => `Confirmar no te cobra. Luego nos escribes por WhatsApp${x} y pagas antes del envío.`, regla = 'Envío gratis en Lima desde S/ 149 en productos de belleza; desde S/ 199 en los distritos más alejados. A provincia se paga siempre.';
    const fijo = 'Lima y Callao: por inDrive, S/ 15, S/ 18 o S/ 30 según tu distrito, y gratis desde S/ 149 en productos de belleza (S/ 199 en los distritos más alejados). Provincia: por Shalom, S/ 20 hasta 5 unidades; si llevas más, te confirmamos el monto antes de pagar.';
    expect(dice()).toEqual(['Envío aparte. Lima: S/ 15, S/ 18 o S/ 30, según distrito. Provincia: S/ 20 hasta 5 unidades.', 'envío desde S/ 15', regla, [fijo, fijo, fijo], cobro(' para coordinar')]);
    precioFijo(false);
    const rango = 'Lima y Callao: por inDrive, aprox. S/ 10 a S/ 30 según tu distrito, y gratis desde S/ 149 en productos de belleza (S/ 199 en los distritos más alejados). Provincia: por Shalom, aprox. S/ 20; sube si llevas más cantidad. Te confirmamos el monto exacto antes de pagar.';
    expect(dice()).toEqual(['Envío aparte. Lima: aprox. S/ 10 a S/ 30, según distrito. Provincia: aprox. S/ 20.', 'envío desde S/ 10', regla, [rango, rango, rango], cobro(', te decimos el total exacto')]);
  });
  it('precio fijo: un monto por destino; a provincia, hasta 5 unidades y después «desde»', () => {
    montar(); const e = TestBed.inject(EnvioService), b = TestBed.inject(BolsaBellezaService);
    const ve = (d: string) => { e.elegir(d); return [e.aprox() + e.rango(), e.sumadoA(66)]; };
    expect([ve('Miraflores'), ve('Comas'), ve('Lurín'), ve(PROVINCIA), ve('Ancón')]).toEqual([['S/ 15', 'S/ 81'], ['S/ 18', 'S/ 84'], ['S/ 30', 'S/ 96'], ['S/ 20', 'S/ 86'], ['', '']]);
    b.fijar(SOL, 5); expect(ve(PROVINCIA)[0]).toBe('S/ 20');
    b.fijar(SOL, 6); expect([ve(PROVINCIA), ve('Miraflores')[0]]).toEqual([['desde S/ 20', 'desde S/ 86'], 'S/ 15']);
    precioFijo(false); expect([ve('Miraflores'), ve(PROVINCIA)]).toEqual([['aprox. S/ 10 a S/ 15', 'S/ 76 a S/ 81'], ['aprox. S/ 20', 'S/ 86']]);
    // Encendido pero con un precio que falta o está mal: valen los rangos en todos, sin mezclar.
    const [uno, ...otros] = ENVIOS.rangos;
    for (const precio of [undefined, 0, '15']) expect([leerCostos({ ...ENVIOS, precioFijo: true, rangos: [{ ...uno, precio }, ...otros] }).fijo, leerCostos({ ...ENVIOS, precioFijo: 'si' }).fijo]).toEqual([false, false]);
  });
  it('el pago dice lo mismo en la ficha, la bolsa y la ayuda', () => {
    montar(); const contenido = TestBed.inject(ContenidoService), { pago } = TIENDA.textos, { paginas } = contenido.tienda(), sin_cobro = contenido.t('sin_cobro');
    expect([pago, sin_cobro]).toEqual(['Yape, Plin, transferencia o tarjeta con enlace de pago por WhatsApp.', 'Confirmar no te cobra. Luego coordinamos por WhatsApp.']);
    // Nada de «los demás medios»: se nombran los que hay, siempre con quién aparece en el Yape. El número nunca va aquí.
    const todos = textos(TIENDA);
    expect(todos.filter((x) => /medios de pago/i.test(x) && x.length > 20)).toEqual([]);
expect(paginas.ayuda.secciones.find((s) => s.id === 'pago')!.texto).toContain('pagas al recibir, con Yape, Plin o transferencia');
    // El titular del Yape solo en Ayuda, Nosotros y legales, y al confirmar; siempre junto al RUC: en la ficha y la bolsa asustaba.
    for (const x of todos.filter((y) => y.includes('Yan Fily'))) expect(x).toContain('RUC 10778522107');
    expect(textos({ ...TIENDA, textos: { ...TIENDA.textos, titular: '' }, preguntasFrecuentes: [], paginas: { ...TIENDA.paginas, ayuda: 0, nosotros: 0, legales: 0 } }).filter((y) => y.includes('Yan Fily'))).toEqual([]);
    expect(todos.filter((x) => /\b9\d{2} ?\d{3} ?\d{3}\b/.test(x))).toEqual([]);
    expect(paginas.bolsa.secciones.find((s) => s.id === 'cierre')!.textos['nota']).toBe(sin_cobro);
    precioFijo(false); expect(contenido.t('sin_cobro')).toBe('Confirmar no te cobra. Primero te decimos el total con envío.');
  });
  it('pago al recibir y envío gratis: las frases autorizadas, y los distritos que dice la ayuda son los de envios.json', () => {
    const { textos: t, preguntasFrecuentes: pf } = TIENDA, ayuda = TIENDA.paginas.ayuda.secciones as { id: string; texto?: string; items?: { id: string; texto: string }[] }[];
    expect([t.franja, t.sello_recibir_lima, t.sello_recibir, t.sello_antes]).toEqual(['Envíos a todo el Perú · En Lima pagas al recibir', 'En Lima pagas al recibir', 'Pagas al recibir', 'Pagas antes del envío']);
    expect(ENVIOS.pagoAlRecibir).toBe(true);
    expect(ENVIOS.rangos.map((r) => r.gratisDesde)).toEqual([149, 149, 199]);
    const costo = ayuda.find((s) => s.id === 'costo-envio')!.items!, dice = (id: string) => costo.find((i) => i.id === id)!.texto;
    for (const d of ENVIOS.rangos[2].distritos) expect(dice('gratis')).toContain(d);
    for (const d of DISTRITOS_LIMA.filter((x) => !leerCostos(ENVIOS).distritos.has(x))) expect(dice('lejanos')).toContain(d);
    expect(pf.find((p) => p.id === 'al-recibir')!.respuesta).toMatch(/^Sí, en Lima y Callao: .*belleza y perfumes en stock\. A provincia.*se paga antes, y los perfumes por encargo se separan con un adelanto\.$/);
    // En las páginas de perfumes no se promete envío gratis: ellos no suman.
    expect(textos([t.franja_perfumes, TIENDA.paginas.perfume, TIENDA.paginas.promocion]).filter((x) => /envío gratis/i.test(x))).toEqual([]);
  });
  it('originales y pedidos entregados: la frase exacta, sin adornos', () => {
    const { textos: t } = TIENDA, todos = [...textos(TIENDA), ...textos(BELLEZA)];
    expect([t.originales, t.entregados]).toEqual(['Productos originales. Si alguno no lo es, te devolvemos tu dinero.', 'Pedidos entregados en Lima y provincias.']);
    expect(todos.filter((x) => /100 ?%|garantizad|certificad|aut[ée]ntic|clientes felices|m[aá]s vendid/i.test(x))).toEqual([]);
    // Sin cifra: en el panel, varios de los 90 pedidos son pruebas.
    expect(todos.filter((x) => /\d+ pedidos entregados|\d+ departamentos/i.test(x))).toEqual([]);
    // Fueron sobre todo perfumes: donde se explica, se dice.
    expect(todos.filter((x) => /pedidos.*belleza entregad|90 .*belleza/i.test(x))).toEqual([]);
  });
  it('un archivo dañado no rompe nada y un distrito desconocido queda por confirmar', () => {
    for (const x of [null, 5, {}, { rangos: 'x' }, { rangos: [null, { desde: 20, hasta: 10, distritos: ['Lince'] }, { desde: 1, hasta: 2 }] }]) expect(leerCostos(x).distritos.size).toBe(0);
    montar();
    const e = TestBed.inject(EnvioService);
    e.elegir('rimac'); expect([e.destino(), e.rango(), e.sumadoA(64)]).toEqual(['Rímac', 'S/ 15', 'S/ 79']);
    e.elegir('Ancón'); expect([e.destino(), e.rango(), e.sumadoA(64)]).toEqual(['Ancón', '', '']);
    e.elegir('Narnia'); expect(e.destino()).toBe('');
    e.elegir(PROVINCIA); expect([e.rango(), e.sumadoA(64)]).toEqual(['S/ 20', 'S/ 84']);
  });
  it('se elige una vez: pasa a «Tus datos», vuelve si se cambia ahí, se recuerda y se puede borrar', () => {
    montar({ providers: [PedidoStore] });
    const e = TestBed.inject(EnvioService); e.elegir('Lince');
    const s = TestBed.inject(PedidoStore);
    expect([s.entrega(), s.distrito()]).toEqual(['LIMA', 'Lince']);
    TestBed.tick(); e.elegir(PROVINCIA); TestBed.tick();
    expect([s.entrega(), e.destino()]).toEqual(['SHALOM', PROVINCIA]);
    s.entrega.set('LIMA'); s.distrito.set('ate'); TestBed.tick();
    expect([e.destino(), s.distrito()]).toEqual(['Ate', 'ate']);
    s.distrito.set('Huachipa'); TestBed.tick();
    expect([e.destino(), s.distrito()]).toEqual(['', 'Huachipa']);
    s.distrito.set('Comas'); TestBed.tick();
    expect(JSON.parse(localStorage.getItem('nurevia_destino_v1')!)).toEqual({ destino: 'Comas' });
    e.elegir(''); TestBed.tick(); expect([s.entrega(), s.distrito()]).toEqual(['', '']);
    e.elegir('Lince'); TestBed.tick(); s.olvidarDatos(); TestBed.tick();
    expect([e.destino(), s.entrega(), s.distrito()]).toEqual(['', '', '']);
  });
  it('sin elegir destino no hay nada marcado, y no se puede confirmar', () => {
    montar({ providers: [PedidoStore] });
    TestBed.inject(BolsaBellezaService).fijar(SOL, 1);
    const s = TestBed.inject(PedidoStore); s.nombre.set('Ana'); s.celular.set('987654321'); TestBed.tick();
    expect([s.entrega(), TestBed.inject(EnvioService).destino(), s.revisar()]).toEqual(['', '', 'Elige a dónde te lo enviamos.']);
  });
  it('el selector: antes de elegir dice los dos costos; después, el envío y el total', () => {
    montar();
    const f = TestBed.createComponent(DestinoComponent), el: HTMLElement = f.nativeElement, ver = () => { f.detectChanges(); return el.querySelector('[role=status]')!.textContent!.replace(/\s+/g, ' ').replace(/\.(?=\S)/g, '. ').trim(); };
    f.componentRef.setInput('precio', 64);
    expect([ver().includes('Provincia: S/ 20 hasta 5 unidades'), el.querySelectorAll('select').length, el.querySelectorAll('option').length]).toEqual([true, 1, 52]);
    const elegir = (v: string) => { const s = el.querySelector('select')!; s.value = v; s.dispatchEvent(new Event('change')); return ver(); };
    expect(elegir('Lince')).toBe('Envío por inDriveS/ 15Llega en1 a 2 díasTotal de 1 unidad con envíoS/ 79');
    precioFijo(false); expect(elegir('Lince')).toBe('Envío por inDriveaprox. S/ 10 a S/ 15Llega en1 a 2 díasTotal de 1 unidad con envíoaprox. S/ 74 a S/ 79'); precioFijo(true);
    expect(elegir('Ancón')).toContain('Envío por inDriveSe confirma por WhatsApp');
    TestBed.inject(BolsaBellezaService).fijar(SOL, 2);
    expect(elegir(PROVINCIA)).toBe('Envío por ShalomS/ 20Llega en2 a 5 días desde el pagoTotal con envíoS/ 148Ese precio vale hasta 5 unidades.');
    precioFijo(false); expect(ver()).toBe('Envío por Shalomaprox. S/ 20Llega en2 a 5 días desde el pagoTotal con envíoaprox. S/ 148Sube si llevas más cantidad.'); precioFijo(true);
    TestBed.inject(BolsaBellezaService).fijar(SOL, 6); expect(ver()).toMatch(/^Envío por Shalomdesde S\/ 20.*Total con envíodesde S\/ \d+Con 6 unidades o más, te confirmamos el monto del envío antes de pagar\.$/);
    f.componentRef.setInput('encargo', true); expect(ver()).not.toContain('días');
  });
  it('la primera opción es provincia y nombra ciudades', () => {
    montar();
    const f = TestBed.createComponent(DestinoComponent); f.detectChanges();
    const o = [...(f.nativeElement as HTMLElement).querySelectorAll('option')].slice(0, 2).map((x) => [x.value, x.textContent]);
    expect(o).toEqual([['', 'Provincia o tu distrito de Lima'], [PROVINCIA, 'Provincia (Arequipa, Cusco…)']]);
  });
  it('arriba de la lista, una sola línea corta: cuándo llega y qué pasa si llega dañado', () => {
    montar();
    const resto = ' Productos originales. Si llega dañado, cambio o devolución.';
    const f = TestBed.createComponent(ConfianzaComponent), e = TestBed.inject(EnvioService), ver = () => { f.detectChanges(); return f.nativeElement.textContent.trim().replace(/\u00a0/g, ' '); };
    expect(ver()).toBe('Envío: Lima 1 a 2 días, provincia 2 a 5.' + resto);
    e.elegir('Lince'); expect(ver()).toBe('Lince: envío S/ 15, 1 a 2 días.' + resto);
    e.elegir(PROVINCIA); expect(ver()).toBe('Provincia: envío S/ 20, 2 a 5 días.' + resto);
    e.elegir('Ancón'); expect(ver()).toBe('Ancón: 1 a 2 días.' + resto);
    f.componentRef.setInput('stock', true); expect(ver()).toMatch(/^En stock\. Ancón/); e.elegir(''); expect(ver()).toBe('En stock: Lima 1 a 2 días, provincia 2 a 5.' + resto);
  });
  it('los plazos dicen lo mismo en todos lados, cuentan desde el pago y nada es «inmediato»', () => {
    const { lima, provincia } = ENVIOS.plazo, todos = [...textos(TIENDA), ...textos(BELLEZA)];
    expect([lima, provincia, Object.keys(ENVIOS).filter((k) => k.startsWith('_'))]).toEqual(['1 a 2 días', '2 a 5 días', []]);
    const conDias = todos.filter((x) => /\d a \d+ días/.test(x));
    expect(conDias.length).toBeGreaterThan(4);
    for (const x of conDias) { expect(x).toMatch(/desde que (confirmas el pago|pagas el envío)/); for (const [d] of x.matchAll(/\d+ a \d+ días/g)) expect([lima, provincia]).toContain(d); }
    expect(todos.filter((x) => /entrega inmediata/i.test(x))).toEqual([]);
    montar();
    const e = TestBed.inject(EnvioService);
    expect([e.llega('Lince'), e.llega(PROVINCIA)]).toEqual(['Llega en 1 a 2 días desde que confirmas el pago.', 'Llega en 2 a 5 días desde que confirmas el pago.']);
    expect(e.llega('')).toBe('Llega en 1 a 2 días a Lima y en 2 a 5 días a provincia, desde que confirmas el pago.');
  });
  it('quién vende y qué pasa si algo sale mal: lo autorizado, sin datos de más ni promesas de más', () => {
    const { tienda } = leerTienda(TIENDA), todos = textos(TIENDA), mal = tienda.paginas.ayuda.secciones.find((s) => s.id === 'si-algo-sale-mal')!;
    expect(mal.visible).toBe(true);
    for (const x of ['dañado, equivocado o no llega', 'te lo cambiamos o te devolvemos el dinero', 'el envío de ese cambio lo pagamos nosotros', '7 días', 'Esto no reduce los derechos que te da la ley.']) expect(mal.texto).toContain(x);
    expect(tienda.paginas.legales.secciones.find((s) => s.id === 'empresa')).toMatchObject({ visible: true, texto: 'Nurevia es de Yan Fily Baca Torres, RUC 10778522107.' });
    expect(todos.filter((x) => /\bDNI\b.*\d{8}|r[ée]gimen|\bRUS\b|factura|@gmail|100 ?% original/i.test(x))).toEqual([]);
    const sinTexto = structuredClone(TIENDA); for (const s of sinTexto.paginas.ayuda.secciones) if (s.id === 'si-algo-sale-mal') s.texto = '';
    expect(leerTienda(sinTexto).tienda.paginas.ayuda.secciones.find((s) => s.id === 'si-algo-sale-mal')!.visible).toBe(false);
    expect(leerCostos({ plazo: { lima: ' dato ', provincia: 5 } }).plazo).toEqual({ lima: 'dato', provincia: '' });
  });
  it('«manchas» solo donde la marca o el nombre oficial lo dicen', () => {
    expect(BELLEZA.productos.filter((p) => /mancha/i.test(JSON.stringify([p.paraQue, p.paraQueCorto, p.datos]))).map((p) => p.slug)).toEqual(['celimax-pore-dark-spot-sunscreen', 'anua-niacinamide-txa-serum']);
  });
});
