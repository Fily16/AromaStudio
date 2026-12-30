import { TestBed } from '@angular/core/testing';
import { BolsaService } from '../../../nucleo/bolsa.service';
import { ListadoCatalogo } from '../../../nucleo/catalogo.service';
import { NO_SE, PielService } from '../../../nucleo/piel.service';
import { montar } from '../../../nucleo/pruebas.ayuda';
import { ListaBellezaComponent } from './lista-belleza.component';

describe('lista con la piel elegida: primero los sueltos', () => {
  const abrir = (guia = true) => {
    montar({ providers: [ListadoCatalogo] });
    const f = TestBed.createComponent(ListaBellezaComponent), el: HTMLElement = f.nativeElement, piel = TestBed.inject(PielService);
    piel.quitar();
    f.componentRef.setInput('productos', TestBed.inject(ListadoCatalogo).resultados()); f.componentRef.setInput('guia', guia); f.detectChanges();
    const ver = (p: string) => { piel.elegir(p); f.detectChanges(); return el.querySelector('.guia')?.textContent!.replace(/[\s\u00a0]+/g, ' ').trim() ?? ''; };
    const toca = (t: string) => { [...el.querySelectorAll<HTMLButtonElement>('.guia button')].find((b) => b.textContent!.trim() === t)!.click(); f.detectChanges(); };
    return { f, el, ver, toca, piel };
  };
  /** Qué va en la lista, en orden: P un producto, R la rutina, G donde empiezan los demás. */
  const orden = (el: HTMLElement) => [...el.querySelector('.n-estante')!.children].map((x) => (x.tagName === 'N-TARJETA' ? 'P' : x.classList.contains('armada') ? 'R' : 'G')).join('');
  it('la más barata que le sirve, con su total y un botón que agrega los 2', () => {
    const { el, ver, toca } = abrir();
    expect(el.querySelector('.guia')).toBeNull();
    for (const p of ['grasa', 'mixta', 'normal']) expect(ver(p)).toContain(`Rutina armada para piel ${p}Limpiador en espuma y protector solar en barraS/ 149`);
    expect([ver('seca').includes('S/ 182'), ver('sensible').includes('S/ 178')]).toEqual([true, true]);
    ver('mixta'); toca('Agregar los 2');
    const b = TestBed.inject(BolsaService).belleza;
    expect([b.unidades(), b.total(), el.querySelector('.guia')!.textContent!.includes('Ver bolsa')]).toEqual([2, 149, true]);
    toca('Ver qué trae'); expect(el.querySelectorAll('.guia li')).toHaveLength(2);
  });
  it('va después del octavo producto suelto, o al final si hay menos: nunca primero', () => {
    const { f, el, ver } = abrir(), todos = TestBed.inject(ListadoCatalogo).resultados();
    for (const p of ['grasa', 'mixta', 'normal', 'seca', 'sensible']) { ver(p); expect(orden(el)).toMatch(/^P{8}R/); }
    f.componentRef.setInput('productos', todos.slice(0, 4)); ver('mixta'); expect(orden(el).replace('G', '')).toBe('PPPPR');
  });
  it('con «No lo sé», las 2 preguntas y los productos debajo; al responder, solo los productos', () => {
    const { el, ver, toca, piel } = abrir();
    expect(ver(NO_SE)).toContain('Responde 2 preguntas'); expect(orden(el)).toMatch(/^P/);
    toca('No'); toca('Brilla en frente, nariz y mentón');
    expect([piel.piel(), !!el.querySelector('n-dos-preguntas'), orden(el)[0]]).toEqual(['mixta', false, 'P']);
  });
  it('en una categoría, solo si trae algo de ahí y sin retinal', () => {
    const { f, ver } = abrir();
    f.componentRef.setInput('categoria', 'serums'); expect(ver('mixta')).toBe('');
    f.componentRef.setInput('categoria', 'proteccion-solar'); expect(ver('grasa')).toContain('S/ 149');
  });
  it('con otros filtros no aparece', () => { expect(abrir(false).ver('mixta')).toBe(''); });
});
