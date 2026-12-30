import { TestBed } from '@angular/core/testing';
import { NO_SE, PielService } from '../nucleo/piel.service';
import { montar } from '../nucleo/pruebas.ayuda';
import { PielComponent } from './piel.component';

describe('«Tu piel»: sin salir de la página', () => {
  const abrir = () => {
    montar();
    const f = TestBed.createComponent(PielComponent), el: HTMLElement = f.nativeElement; f.detectChanges();
    const toca = (t: string) => { [...el.querySelectorAll('button')].find((b) => b.textContent!.trim().startsWith(t))!.click(); f.detectChanges(); };
    toca('Tu piel');
    return { el, toca, piel: TestBed.inject(PielService) };
  };
  it('«No lo sé» es la primera opción y nadie manda a esperar 30 minutos', () => {
    const { el, toca, piel } = abrir();
    expect([el.querySelector('.panel button b')!.textContent, /30 minutos/.test(el.textContent!)]).toEqual(['No lo sé', false]);
    toca('No lo sé');
    expect([piel.piel(), el.querySelector('.panel')]).toEqual([NO_SE, null]);
  });
  it('dos preguntas bastan', () => {
    for (const [r, slug] of [['Brilla en casi todo', 'grasa'], ['Brilla en frente, nariz y mentón', 'mixta'], ['Se siente tirante', 'seca'], ['Ni brilla ni tira', 'normal']]) {
      const { el, piel } = abrir(), chico = (t: string) => [...el.querySelectorAll<HTMLButtonElement>('fieldset button')].find((b) => b.textContent!.trim() === t)!;
      expect(el.querySelectorAll('fieldset').length).toBe(1);
      chico('No').click(); TestBed.tick(); chico(r).click();
      expect(piel.piel()).toBe(slug);
      TestBed.resetTestingModule();
    }
    const { el, piel } = abrir();
    el.querySelector<HTMLButtonElement>('fieldset button')!.click();
    expect(piel.piel()).toBe('sensible');
  });
});
