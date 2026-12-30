import { TestBed } from '@angular/core/testing';
import { montar, precioFijo } from '../../nucleo/pruebas.ayuda';
import { InicioComponent } from './inicio.component';

describe('portada: Lima y provincia', () => {
  it('los montos salen de envios.json, con el precio exacto o aproximado, en 4 renglones por lado', () => {
    montar();
    const f = TestBed.createComponent(InicioComponent), el: HTMLElement = f.nativeElement;
    const dice = (id: string) => { f.detectChanges(); return [...el.querySelectorAll(`.motivos .${id} span`)].map((x) => x.textContent!.replace(/\u00a0/g, ' ')); };
    expect([dice('lima').length, dice('provincia').length]).toEqual([4, 4]);
    expect([dice('lima')[2], dice('provincia')[2]]).toEqual(['Envío desde S/ 15', 'Envío S/ 20 hasta 5 unidades']);
    precioFijo(false);
    expect([dice('lima')[2], dice('provincia')[2]]).toEqual(['Envío desde S/ 10', 'Envío aprox. S/ 20']);
  });
  it('primero 4 productos, después Lima y provincia, y la rutina tras los 8', () => {
    montar();
    const f = TestBed.createComponent(InicioComponent), el: HTMLElement = f.nativeElement; f.detectChanges();
    const orden = [...el.querySelectorAll('.productos > .n-estante n-tarjeta, .motivos, n-elige-rutina')].map((x) => (x.tagName === 'N-TARJETA' ? 'P' : x.tagName === 'UL' ? 'E' : 'R')).join('');
    expect(orden).toBe('PPPPEPPPPR');
  });
});
