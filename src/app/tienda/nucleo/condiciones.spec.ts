import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import ENVIOS from '../../../../public/contenido/envios.json';
import { DISTRITOS_LIMA } from '../../data/distritos-lima';
import { CartService } from '../../services/cart.service';
import { DestinoComponent, EnvioCortoComponent } from '../ui/destino.component';
import { CompromisosComponent, EnvioYPagoComponent } from '../ui/compromiso.component';
import { EnvioGratisComponent } from '../ui/envio-gratis.component';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { CondicionesService, envioGratis } from './condiciones.service';
import { leerCostos } from './costos-envio';
import { EnvioService, PROVINCIA } from './envio.service';
import { PedidoStore } from './pedido.store';
import { RegaloService } from './regalo.service';
import { montar, perfume } from './pruebas.ayuda';

const SOL = 'tocobo-cica-cooling-sun-stick', COTTON = 'tocobo-cotton-soft-sun-stick', RELIEF = 'beautyofjoseon-relief-sun', FOAM = 'skin1004-poremizing-deep-cleansing-foam', RETINAL = 'celimax-retinal-shot-booster';
const LEJANOS = ['Ancón', 'Cieneguilla', 'Pucusana', 'Punta Hermosa', 'Punta Negra', 'San Bartolo', 'Santa María del Mar'];

describe('envío gratis y pago al recibir', () => {
  afterEach(() => TestBed.resetTestingModule());
  const abrir = () => { montar({ productos: of([perfume(1)]), stock: { 1: 9 } }); return { e: TestBed.inject(EnvioService), b: TestBed.inject(BolsaBellezaService), c: TestBed.inject(CondicionesService) }; };

  it('la regla: desde el monto exacto de su rango; provincia y los lejanos, nunca', () => {
    const { distritos, provincia } = leerCostos({ ...ENVIOS, provincia: { ...ENVIOS.provincia, gratisDesde: 1 } });
    const vale = (d: string, n: number) => envioGratis(distritos.get(d) ?? null, n);
    expect([vale('Miraflores', 148), vale('Miraflores', 149), vale('Callao', 149), vale('Ventanilla', 198.99), vale('Ventanilla', 199)]).toEqual([false, true, true, false, true]);
    expect([envioGratis(provincia, 5000), envioGratis(null, 5000), ...LEJANOS.map((d) => vale(d, 5000))]).toEqual(Array(9).fill(false));
    // Un monto dañado no regala nada.
    for (const gratisDesde of [0, -5, '149', null, Infinity]) expect(envioGratis(leerCostos({ rangos: [{ desde: 1, hasta: 2, gratisDesde, distritos: ['Lince'] }] }).distritos.get('Lince')!, 9999)).toBe(false);
  });
  it('pago al recibir solo donde hay tarifa y el archivo lo permite', () => {
    const { e } = abrir();
    expect(DISTRITOS_LIMA.filter((d) => !e.alRecibir(d))).toEqual(LEJANOS);
    expect([e.alRecibir(PROVINCIA), e.alRecibir(''), leerCostos({}).pagoAlRecibir, leerCostos({ pagoAlRecibir: 'si' }).pagoAlRecibir]).toEqual([false, false, false, false]);
  });
  it('cuánto falta, el total y lo que se sugiere: con uno solo de ellos ya es gratis', () => {
    const { e, b, c } = abrir();
    e.elegir('Miraflores');
    expect([c.faltan(), c.gratis(), c.sugeridos().productos.length]).toEqual([0, false, 0]);
    b.fijar(SOL, 1); b.fijar(COTTON, 1); // 130
    expect([c.faltan(), c.avancePct()]).toEqual([19, 87]);
    const { productos, completan } = c.sugeridos();
    expect([completan, productos.length, productos.some((v) => [SOL, COTTON, RETINAL].includes(v.belleza!.slug)), productos.every((v) => v.belleza!.paso !== 'proteger')]).toEqual([true, 3, false, true]);
    for (const v of productos) { b.agregar(v.belleza!.slug); expect([v.nombreCorto, c.gratis()]).toEqual([v.nombreCorto, true]); b.quitar(v.belleza!.slug); }
    b.agregar(productos[0].belleza!.slug);
    expect([c.faltan(), c.sugeridos().productos.length]).toEqual([0, 0]);
    e.elegir('Ventanilla'); b.fijar(SOL, 1); b.quitar(COTTON); b.quitar(productos[0].belleza!.slug);
    expect([c.faltan(), c.sugeridos().completan, c.sugeridos().productos.length]).toEqual([135, false, 3]);
    e.elegir(PROVINCIA); expect([c.faltan(), c.gratis()]).toEqual([0, false]);
  });
  it('los perfumes no suman para el envío gratis', () => {
    const { e, b, c } = abrir();
    e.elegir('Lince'); b.fijar(SOL, 1); TestBed.inject(CartService).addItem(perfume(1), 5, 'STOCK', 105);
    expect([c.gratis(), c.faltan()]).toEqual([false, 85]);
  });
  it('la bolsa lo dice con el destino elegido, y nada donde el envío se paga siempre', () => {
    const { e, b } = abrir();
    const f = TestBed.createComponent(EnvioGratisComponent), dice = () => { f.detectChanges(); return f.nativeElement.textContent.replace(/[\s\u00a0]+/g, ' ').trim(); };
    b.fijar(SOL, 1); b.fijar(COTTON, 1);
    expect(dice()).toBe('');
    e.elegir('Miraflores'); expect(dice()).toMatch(/^Te faltan S\/ 19 para el envío gratis a Miraflores\. ?Con uno de estos lo completas:/);
    expect(f.nativeElement.querySelectorAll('li n-comprar button').length).toBe(3);
    b.fijar(RELIEF, 1); expect(dice()).toBe('');
    for (const d of ['Ancón', PROVINCIA]) { e.elegir(d); expect(dice()).toBe(''); }
  });
  it('la ficha: desde cuánto, cuánto falta y el total; en la barra, corto', () => {
    const { e, b } = abrir();
    const f = TestBed.createComponent(DestinoComponent), corto = TestBed.createComponent(EnvioCortoComponent);
    f.componentRef.setInput('precio', 64); f.componentRef.setInput('belleza', true); corto.componentRef.setInput('belleza', true);
    const limpio = (x: { detectChanges(): void; nativeElement: HTMLElement }, q = '') => { x.detectChanges(); return (q ? x.nativeElement.querySelector(q)! : x.nativeElement).textContent!.replace(/[\s\u00a0]+/g, ' ').trim(); };
    const dice = () => limpio(f, '[role=status]');
    expect([dice() === 'Lima: S/ 15, S/ 18 o S/ 30, gratis desde S/ 149 según distrito. Provincia: S/ 20 hasta 5 unidades.', !dice().includes('Llega'), limpio(corto)]).toEqual([true, true, 'envío desde S/ 15']);
    e.elegir('Lince');
    for (const x of ['Envío por inDriveS/ 15', 'Llega en1 a 2 días', 'Total de 1 unidad con envíoS/ 79', 'Gratis desde S/ 149 en productos de belleza.']) expect(dice()).toContain(x);
    expect(limpio(corto)).toBe('envío S/ 15');
    b.fijar(SOL, 2); expect(dice()).toContain('Te faltan S/ 21 para el envío gratis a Lince.');
    b.fijar(FOAM, 1); expect([dice(), limpio(corto)]).toEqual(['Envío por inDriveGratisLlega en1 a 2 díasTotal con envíoS/ 211', 'envío gratis']);
    e.elegir('Ancón'); expect([dice().includes('ratis'), dice().includes('Llega en1 a 2 días desde el pago')]).toEqual([false, true]);
  });
  it('los tres renglones junto a Agregar: cuándo se paga en ese destino, con lo de encargo dicho aparte', () => {
    const { e } = abrir(), f = TestBed.createComponent(CompromisosComponent);
    const dice = (pago: string, d: string) => { e.elegir(d); f.componentRef.setInput('pago', pago); f.detectChanges(); return f.nativeElement.querySelector('b').textContent; };
    expect([dice('stock', ''), dice('stock', 'Lince'), dice('stock', PROVINCIA), dice('stock', 'Ancón'), dice('mixto', 'Lince'), dice('encargo', 'Lince')]).toEqual([
      'En Lima pagas al recibir', 'Pagas al recibir', 'Lo recoges en tu agencia Shalom', 'Pagas antes del envío', 'Belleza al recibir; el encargo, antes', 'Lo separas con un adelanto']);
    dice('stock', ''); expect(f.nativeElement.textContent).toContain('En Lima pagas al recibirCon Yape, Plin o transferencia; o antes, con tarjeta. A provincia');
    dice('stock', 'Lince'); expect(f.nativeElement.textContent).toContain('Pagas al recibirCon Yape, Plin o transferencia; o antes, con tarjeta. Confirmar');
    for (const [p, d] of [['stock', 'Ancón'], ['mixto', 'Lince'], ['encargo', 'Lince']]) { dice(p, d); expect(f.nativeElement.textContent).not.toContain('Con Yape'); }
    const li = [...f.nativeElement.querySelectorAll('li')] as HTMLElement[];
    expect([li.length, li[0].textContent!.includes('Confirmar no te cobra.'), li[1].textContent!.trim(), li[2].querySelector('a')!.getAttribute('href')]).toEqual([3, true, 'Original o te devolvemos tu dinero90 pedidos entregados en Lima y 13 departamentos del Perú.', '/ayuda#si-algo-sale-mal']);
    f.componentRef.setInput('sinCobro', true); f.detectChanges(); expect(f.nativeElement.textContent).not.toContain('Confirmar');
    // A provincia se le habla de lo suyo, sin callar que se paga antes.
    f.componentRef.setInput('sinCobro', false); dice('stock', PROVINCIA);
    expect(f.nativeElement.textContent).toContain('Pagas antes del envío. Confirmar no te cobra.'); expect(f.nativeElement.querySelector('li').textContent).toBe('Si no llega, te devolvemos tu dineroSi llega dañado o equivocado, lo cambiamos: avísanos dentro de los 7 días de recibirlo.');
    dice('stock', ''); expect(f.nativeElement.textContent).toContain('A provincia, por Shalom: 2 a 5 días.');
    // Ocho palabras como mucho por título.
    for (const x of [...f.nativeElement.querySelectorAll('b, a')] as HTMLElement[]) expect(x.textContent!.split(' ').length).toBeLessThanOrEqual(8);
  });
  it('plegado, el detalle del pago según lo que lleva', () => {
    const { e } = abrir(), f = TestBed.createComponent(EnvioYPagoComponent);
    const dice = (pago: string, d: string) => { e.elegir(d); f.componentRef.setInput('pago', pago); f.detectChanges(); return f.nativeElement.querySelector('.cuerpo p').textContent.split(/[:,] (?:con )?Yape/)[0]; };
    expect([dice('stock', 'Lince'), dice('mixto', 'Lince'), dice('mixto', ''), dice('mixto', PROVINCIA), dice('encargo', 'Lince'), dice('stock', 'Ancón')]).toEqual([
      'Al recibir', 'La belleza y su envío, al recibir. Los perfumes por encargo, antes', 'En Lima, la belleza y su envío al recibir. Los perfumes por encargo y todo lo de provincia, antes', 'Antes del envío', 'Los perfumes por encargo se separan con un adelanto y el resto se paga cuando llegan', 'Antes del envío']);
    expect(f.nativeElement.querySelector('details').open).toBe(false);
  });
  it('el pedido: paga al recibir salvo que diga otra cosa, y solo donde se puede', () => {
    montar({ productos: of([perfume(1)]), stock: { 1: 9 }, providers: [PedidoStore] });
    const b = TestBed.inject(BolsaBellezaService), s = TestBed.inject(PedidoStore); b.fijar(SOL, 3); TestBed.tick();
    const va = (d: string) => { TestBed.inject(EnvioService).elegir(d); TestBed.tick(); return [s.puedePagarAlRecibir(), s.cuerpo().payOnDelivery, s.envioGratis()]; };
    expect([va('Lince'), va('Ventanilla'), va('Ancón'), va(PROVINCIA), va('')]).toEqual([[true, true, true], [true, true, false], [false, undefined, false], [false, undefined, false], [false, undefined, false]]);
    s.pagoElegido.set('antes'); expect(va('Lince')).toEqual([true, false, true]);
    // Perfumes en stock: también al recibir, sin envío gratis. Por encargo, no.
    s.pagoElegido.set('recibir'); b.vaciar(); const cart = TestBed.inject(CartService); cart.addItem(perfume(1), 5, 'STOCK', 105);
    expect([va('Lince'), va(PROVINCIA), va('Ancón')]).toEqual([[true, true, false], [false, undefined, false], [false, undefined, false]]);
    // Un regalo se paga antes, para no cobrarle a quien lo recibe; se puede cambiar.
    TestBed.inject(RegaloService).es.set(true); expect(va('Lince')).toEqual([true, false, false]);
    va(PROVINCIA); expect(s.recibeOtro()).toBe(true);
  });
});
