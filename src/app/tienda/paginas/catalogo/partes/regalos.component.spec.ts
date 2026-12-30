import { TestBed } from '@angular/core/testing';
import { ListadoCatalogo } from '../../../nucleo/catalogo.service';
import { EnvioService } from '../../../nucleo/envio.service';
import { montar, precioFijo } from '../../../nucleo/pruebas.ayuda';
import { ListaBellezaComponent } from './lista-belleza.component';
import { RegalosComponent } from './regalos.component';

describe('regalos', () => {
  const limpio = (e: Element) => e.textContent!.replace(/[\s\u00a0]+/g, ' ').trim();
  it('el presupuesto filtra y dice la verdad cuando solo queda una clase de producto', () => {
    montar({ providers: [ListadoCatalogo] });
    const l = TestBed.inject(ListadoCatalogo); l.cambiar({ todaPiel: true });
    const f = TestBed.createComponent(RegalosComponent), el: HTMLElement = f.nativeElement; f.detectChanges();
    const botones = [...el.querySelectorAll<HTMLButtonElement>('.montos button')];
    expect([botones.map(limpio), el.querySelector('.hay')!.textContent]).toEqual([['Hasta S/ 70', 'Hasta S/ 100', 'Todos'], '']);
    botones[1].click(); f.detectChanges();
    expect(l.resultados().every((v) => v.precio.valor! <= 100)).toBe(true);
    expect(limpio(el.querySelector('.hay')!)).toMatch(/^Hasta S\/ 100 solo tenemos protección solar\. Lo siguiente es .+, S\/ 106\.$/);
  });
  it('cada tarjeta suma el envío del destino; fuera de regalo, no', () => {
    montar({ providers: [ListadoCatalogo] });
    const l = TestBed.inject(ListadoCatalogo); l.cambiar({ todaPiel: true, precioMax: 65 });
    const f = TestBed.createComponent(ListaBellezaComponent), el: HTMLElement = f.nativeElement;
    f.componentRef.setInput('productos', l.resultados()); f.componentRef.setInput('conEnvio', true); f.detectChanges();
    const dice = () => limpio(el.querySelector('.hoy p')!);
    expect(dice()).toBe('S/ 79 a S/ 94 con envío');
    TestBed.inject(EnvioService).elegir('Los Olivos'); f.detectChanges(); expect(dice()).toBe('S/ 82 con envío');
    precioFijo(false); f.detectChanges(); expect(dice()).toBe('aprox. S/ 76 a S/ 82 con envío');
    precioFijo(true);
    f.componentRef.setInput('conEnvio', false); f.detectChanges(); expect(el.querySelector('.hoy p')).toBeNull();
  });
});
