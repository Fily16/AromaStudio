import { TestBed } from '@angular/core/testing';
import BELLEZA from '../../../../public/contenido/belleza.json';
import ENVIOS from '../../../../public/contenido/envios.json';
import TIENDA from '../../../../public/contenido/tienda.json';
import { DISTRITOS_LIMA } from '../../data/distritos-lima';
import { DestinoComponent, EnvioListaComponent } from '../ui/destino.component';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { EnvioService, PROVINCIA, leerCostos } from './envio.service';
import { PedidoStore } from './pedido.store';
import { montar } from './pruebas.ayuda';
import { leerTienda } from './validar-contenido';

const SOL = 'tocobo-cica-cooling-sun-stick';
const textos = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(textos) : []);

describe('costo de envío', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('cada distrito está en un solo rango o dice que se confirma, y los rangos cubren lo publicado por otros', () => {
    const puestos = ENVIOS.rangos.flatMap((r) => r.distritos), { distritos } = leerCostos(ENVIOS);
    expect([new Set(puestos).size, puestos.filter((d) => !DISTRITOS_LIMA.includes(d))]).toEqual([puestos.length, []]);
    expect(DISTRITOS_LIMA.filter((d) => !distritos.has(d))).toEqual(['Ancón', 'Cieneguilla', 'Pucusana', 'Punta Hermosa', 'Punta Negra', 'San Bartolo', 'Santa María del Mar']);
    const publicado: [string, number][] = [['Lince', 10], ['San Juan de Lurigancho', 10], ['Callao', 12], ['Chorrillos', 12], ['Chorrillos', 15], ['Villa El Salvador', 12], ['Carabayllo', 14],
      ['La Punta', 14], ['Lurigancho', 16], ['Santa Rosa', 16], ['Chaclacayo', 18], ['Mi Perú', 18], ['Pachacámac', 16], ['Lurín', 16], ['Lurín', 30]];
    for (const [d, n] of publicado) { const c = distritos.get(d)!; expect([d, c.desde <= n && n <= c.hasta]).toEqual([d, true]); }
  });
  it('los textos dicen los mismos montos que envios.json, siempre aproximados, y nada de contra entrega', () => {
    const todos = textos(TIENDA), min = Math.min(...ENVIOS.rangos.map((r) => r.desde)), max = Math.max(...ENVIOS.rangos.map((r) => r.hasta));
    const deEnvio = todos.filter((x) => /inDrive|Shalom|env[ií]o/i.test(x) && /S\/ \d/.test(x));
    expect(deEnvio.length).toBeGreaterThan(6);
    for (const x of deEnvio) {
      expect(x).not.toMatch(/S\/ 15(?!\d)|unos S\//);
      if (/Lima/.test(x)) expect(x).toContain(`aprox. S/ ${min} a S/ ${max}`);
      if (/[Pp]rovincia/.test(x)) expect(x).toContain(`aprox. S/ ${ENVIOS.provincia.desde}`);
    }
    expect([...todos, ...textos(BELLEZA)].filter((x) => /contra ?entrega|contraentrega/i.test(x))).toEqual([]);
  });
  it('el pago dice lo mismo en la ficha, la bolsa y la ayuda', () => {
    const { pago, sin_cobro } = TIENDA.textos, { paginas } = leerTienda(TIENDA).tienda;
    expect([pago, sin_cobro]).toEqual(['Yape, Plin, transferencia, tarjeta y los demás medios de pago.', 'Confirmar no te cobra. Primero te decimos el total con envío.']);
    expect(textos(TIENDA).filter((x) => /medios de pago/i.test(x) && x.length > 40 && !x.startsWith(pago))).toEqual([]);
    expect(paginas.ayuda.secciones.find((s) => s.id === 'pago')!.texto).toContain(`${pago} ${sin_cobro}`);
    expect(paginas.bolsa.secciones.find((s) => s.id === 'cierre')!.textos['nota']).toBe(sin_cobro);
  });
  it('un archivo dañado no rompe nada y un distrito desconocido queda por confirmar', () => {
    for (const x of [null, 5, {}, { rangos: 'x' }, { rangos: [null, { desde: 20, hasta: 10, distritos: ['Lince'] }, { desde: 1, hasta: 2 }] }]) expect(leerCostos(x).distritos.size).toBe(0);
    montar();
    const e = TestBed.inject(EnvioService);
    e.elegir('rimac'); expect([e.destino(), e.rango(), e.sumadoA(64)]).toEqual(['Rímac', 'S/ 10 a S/ 15', 'S/ 74 a S/ 79']);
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
    s.olvidarDatos(); TestBed.tick();
    expect([e.destino(), s.distrito()]).toEqual(['', '']);
  });
  it('el selector: antes de elegir dice los dos costos; después, el envío y el total', () => {
    montar();
    const f = TestBed.createComponent(DestinoComponent), el: HTMLElement = f.nativeElement, ver = () => { f.detectChanges(); return el.querySelector('[role=status]')!.textContent!.replace(/\s+/g, ' ').replace(/\.(?=\S)/g, '. ').trim(); };
    f.componentRef.setInput('precio', 64);
    expect([ver().includes('Provincia: aprox. S/ 20'), el.querySelectorAll('select').length, el.querySelectorAll('option').length]).toEqual([true, 1, 52]);
    const elegir = (v: string) => { const s = el.querySelector('select')!; s.value = v; s.dispatchEvent(new Event('change')); return ver(); };
    expect(elegir('Lince')).toBe('Envío a Lince, por inDrive: aprox. S/ 10 a S/ 15. Total de 1 unidad con envío: aprox. S/ 74 a S/ 79. Te confirmamos el monto exacto antes de pagar.');
    expect(elegir('Ancón')).toContain('Envío a Ancón: se confirma por WhatsApp.');
    TestBed.inject(BolsaBellezaService).fijar(SOL, 2);
    expect(elegir(PROVINCIA)).toBe('Envío por Shalom: aprox. S/ 20. Sube si llevas más cantidad. Total de tu bolsa con envío: aprox. S/ 148. Te confirmamos el monto exacto antes de pagar.');
  });
  it('sin destino, la lista no dice nada; con destino, el envío una sola vez', () => {
    montar();
    const f = TestBed.createComponent(EnvioListaComponent), e = TestBed.inject(EnvioService), ver = () => { f.detectChanges(); return f.nativeElement.textContent.trim(); };
    expect(ver()).toBe('');
    e.elegir('Lince'); expect(ver()).toBe('Envío a Lince: aprox. S/ 10 a S/ 15.');
    e.elegir('Ancón'); expect(ver()).toBe('Envío a Ancón: se confirma por WhatsApp.');
  });
  it('lo que falta del dueño no se ve; al escribirlo, aparece solo', () => {
    expect([ENVIOS.plazo, Object.keys(ENVIOS).filter((k) => k.startsWith('_'))]).toEqual([{ lima: '', provincia: '' }, []]);
    const { tienda } = leerTienda(TIENDA), ver = (t: typeof tienda) => [t.paginas.ayuda.secciones.find((s) => s.id === 'si-algo-sale-mal')!.visible, t.paginas.nosotros.secciones.find((s) => s.id === 'equipo')!.visible];
    expect(ver(tienda)).toEqual([false, false]);
    const lleno = structuredClone(TIENDA) as typeof TIENDA;
    for (const s of [...lleno.paginas.ayuda.secciones, ...lleno.paginas.nosotros.secciones]) if (s.id === 'si-algo-sale-mal' || s.id === 'equipo') s.texto = 'Dato de prueba.';
    expect(ver(leerTienda(lleno).tienda)).toEqual([true, true]);
    expect(leerCostos({ plazo: { lima: ' dato ', provincia: 5 } }).plazo).toEqual({ lima: 'dato', provincia: '' });
  });
  it('«manchas» solo donde la marca o el nombre oficial lo dicen', () => {
    expect(BELLEZA.productos.filter((p) => /mancha/i.test(JSON.stringify([p.paraQue, p.paraQueCorto, p.datos]))).map((p) => p.slug)).toEqual(['celimax-pore-dark-spot-sunscreen', 'anua-niacinamide-txa-serum']);
  });
});
