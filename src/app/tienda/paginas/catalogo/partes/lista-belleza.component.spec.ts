import { TestBed } from '@angular/core/testing';
import { BolsaService } from '../../../nucleo/bolsa.service';
import { ListadoCatalogo } from '../../../nucleo/catalogo.service';
import { NO_SE, PielService } from '../../../nucleo/piel.service';
import { montar } from '../../../nucleo/pruebas.ayuda';
import { ListaBellezaComponent } from './lista-belleza.component';

describe('lista con la piel elegida: su rutina arriba', () => {
  const abrir = (guia = true) => {
    montar({ providers: [ListadoCatalogo] });
    const f = TestBed.createComponent(ListaBellezaComponent), el: HTMLElement = f.nativeElement, piel = TestBed.inject(PielService);
    piel.quitar();
    f.componentRef.setInput('productos', TestBed.inject(ListadoCatalogo).resultados()); f.componentRef.setInput('guia', guia); f.detectChanges();
    const ver = (p: string) => { piel.elegir(p); f.detectChanges(); return el.querySelector('.guia')?.textContent!.replace(/[\s\u00a0]+/g, ' ').trim() ?? ''; };
    const toca = (t: string) => { [...el.querySelectorAll<HTMLButtonElement>('.guia button')].find((b) => b.textContent!.trim() === t)!.click(); f.detectChanges(); };
    return { f, el, ver, toca, piel };
  };
  it('la más barata que le sirve, con su total y un botón que agrega los 2', () => {
    const { el, ver, toca } = abrir();
    expect(el.querySelector('.guia')).toBeNull();
    for (const p of ['grasa', 'mixta', 'normal']) expect(ver(p)).toContain(`Rutina armada para piel ${p}Limpiador en espuma y protector solar en barraS/ 149`);
    expect([ver('seca').includes('S/ 182'), ver('sensible').includes('S/ 178')]).toEqual([true, true]);
    ver('mixta'); toca('Agregar los 2');
    const b = TestBed.inject(BolsaService).belleza;
    expect([b.unidades(), b.total(), el.querySelector('.guia')!.textContent!.includes('Ver bolsa')]).toEqual([2, 149, true]);
    toca('Ver sueltos'); expect(el.querySelectorAll('.guia li')).toHaveLength(2);
  });
  it('con «No lo sé», las 2 preguntas ahí mismo; al responder, la rutina', () => {
    const { el, ver, toca, piel } = abrir();
    expect(ver(NO_SE)).toContain('2 preguntas');
    toca('No'); toca('Brilla en frente, nariz y mentón');
    expect([piel.piel(), el.querySelector('.guia')!.textContent!.includes('piel mixta')]).toEqual(['mixta', true]);
  });
  it('en una categoría, la que trae algo de ahí; si lleva retinal, la básica', () => {
    const { f, ver } = abrir();
    f.componentRef.setInput('categoria', 'serums'); expect([ver('mixta').includes('S/ 149'), /retin/i.test(ver('mixta'))]).toEqual([true, false]);
    f.componentRef.setInput('categoria', 'proteccion-solar'); expect(ver('grasa')).toContain('S/ 149');
  });
  it('con otros filtros no aparece', () => { expect(abrir(false).ver('mixta')).toBe(''); });
});
