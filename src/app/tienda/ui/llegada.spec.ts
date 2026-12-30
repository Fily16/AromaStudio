import { TestBed } from '@angular/core/testing';
import TIENDA from '../../../../public/contenido/tienda.json';
import { ListadoCatalogo } from '../nucleo/catalogo.service';
import { ContenidoService } from '../nucleo/contenido.service';
import { EnvioService, PROVINCIA } from '../nucleo/envio.service';
import { Palanca } from '../nucleo/modelos';
import { montar } from '../nucleo/pruebas.ayuda';
import { CompromisosComponent } from './compromiso.component';
import { ConfianzaComponent } from './destino.component';
import { PieComponent } from './pie.component';

const limpio = (e: Element | null) => (e?.textContent ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
const abrir = (de: unknown, ...p: Palanca[]) => {
  TestBed.inject(ContenidoService)['cruda'].update((t) => ({ ...t, palancas: { ...t.palancas, ...Object.fromEntries(p.map((x) => [x, true])) } }));
  const f = TestBed.createComponent<unknown>(de as never), el = f.nativeElement as HTMLElement, e = TestBed.inject(EnvioService);
  return { f, el, dice: (d: string, donde = '') => { e.elegir(d); f.detectChanges(); return limpio(donde ? el.querySelector(donde) : el); } };
};

describe('la fecha de llegada, antes de elegir destino', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-30T15:00:00-05:00') }); });
  afterEach(() => { vi.useRealTimers(); TestBed.resetTestingModule(); });
  const fecha = 'En Lima llega entre el jue 31 y el sáb 2';

  it('junto a «Agregar»: la de Lima, estimada, y el plazo de provincia; con destino la dice «n-destino»', () => {
    montar(); const { el, f, dice } = abrir(CompromisosComponent, 'fechaLlegada', 'provinciaAdelanto');
    expect(dice('', 'li:nth-child(2)')).toBe(fecha + 'Estimado si confirmas hoy. A provincia: 2 a 5 días.');
    expect([dice('').match(/2 a 5 días/g)!.length, /mañana|1 a 2 días/.test(limpio(el))]).toEqual([1, false]);
    for (const d of ['Lince', 'Ancón', PROVINCIA]) expect(dice(d)).not.toMatch(/En Lima llega|jue 31/);
    f.componentRef.setInput('sinCobro', true); expect(dice('', 'li')).toContain(fecha);
  });
  it('lo que va por encargo no la lleva, y sin el interruptor todo sigue igual', () => {
    montar(); const { f, dice } = abrir(CompromisosComponent, 'fechaLlegada');
    for (const p of ['encargo', 'mixto']) { f.componentRef.setInput('pago', p); expect(dice('')).not.toMatch(/jue 31|Estimado/); }
    TestBed.resetTestingModule(); montar(); expect(abrir(CompromisosComponent).dice('')).toContain('A provincia, por Shalom: 2 a 5 días.');
  });
  it('arriba de la belleza, una línea; en perfumes, que mezcla encargos, siguen los días', () => {
    montar(); const { f, dice } = abrir(ConfianzaComponent, 'fechaLlegada', 'compararPrecio');
    expect(['', 'Lince', PROVINCIA, 'Ancón'].map((d) => dice(d, 'p').replace(/ ?Productos originales.*/, ''))).toEqual([
      'Lima: llega aprox. jue 31 a sáb 2. Provincia: 2 a 5 días.', 'Envío S/ 15: llega aprox. jue 31 a sáb 2.', 'Envío S/ 20: llega aprox. sáb 2 a mié 6.', 'Llega aprox. jue 31 a sáb 2.']);
    f.componentRef.setInput('stock', true); expect([dice('', 'p'), dice('Lince', 'p')].join()).toMatch(/^En stock: Lima 1 a 2 días, provincia 2 a 5\..*En stock\. Lince: envío S\/ 15, 1 a 2 días\./);
  });
  it('con destinoSimple, la línea de los costos se queda', () => { montar(); expect(abrir(ConfianzaComponent, 'fechaLlegada', 'destinoSimple').dice('', 'p')).toMatch(/^Envío: Lima desde/); });
  it('una búsqueda que solo trae perfumes tampoco la lleva', () => {
    montar({ providers: [{ provide: ListadoCatalogo, useValue: { resultados: () => [{ tipo: 'perfume' }] } }] });
    expect(abrir(ConfianzaComponent, 'fechaLlegada').dice('', 'p')).toMatch(/^Envío: Lima 1 a 2 días, provincia 2 a 5\./);
  });
});

describe('plazo para avisar que llegó dañado o equivocado', () => {
  afterEach(() => TestBed.resetTestingModule());
  it('va junto al botón en Lima, provincia y bolsa, y nunca suena a cambio porque no gustó', () => {
    montar(); const { f, dice } = abrir(CompromisosComponent, 'provinciaAdelanto');
    for (const bolsa of [false, true]) {
      f.componentRef.setInput('sinCobro', bolsa);
      for (const d of ['', 'Lince', 'Ancón']) expect(dice(d)).toContain('Cambio si llega dañado o equivocadoAvísanos dentro de los 7 días de recibirlo.');
      expect(dice(PROVINCIA)).toContain('Si no llega, te devolvemos tu dineroSi llega dañado o equivocado, lo cambiamos: avísanos dentro de los 7 días de recibirlo.');
    }
    // Cada texto que ofrece un cambio dice en qué casos.
    const t = TIENDA.textos; for (const x of [t.sello_mal, t.sello_mal_provincia_nota, t.comparar_incluye_antes]) expect(x).toContain('dañado o equivocado');
    expect(t.comparar_incluye_antes).toContain('7 días de recibirlo');
  });
  it('el pie lleva a esa parte de Ayuda, junto a «Envíos»', () => {
    montar(); const { f, el } = abrir(PieComponent); f.detectChanges();
    const a = [...el.querySelectorAll('nav a')], i = a.findIndex((x) => limpio(x) === 'Cambios y devoluciones');
    expect([limpio(a[i - 1]), a[i].getAttribute('href')]).toEqual(['Envíos', '/ayuda#si-algo-sale-mal']);
  });
});
