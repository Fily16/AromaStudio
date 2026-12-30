import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { PielService } from '../../nucleo/piel.service';
import { montar } from '../../nucleo/pruebas.ayuda';
import { ProductoBellezaComponent } from './producto-belleza.component';

describe('ficha de belleza: «¿me sirve?» antes del precio', () => {
  afterEach(() => TestBed.resetTestingModule());
  const ficha = (slug: string, piel = '') => {
    montar({ providers: [{ provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ slug })), snapshot: {} } }] });
    if (piel) TestBed.inject(PielService).elegir(piel);
    const f = TestBed.createComponent(ProductoBellezaComponent); f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    return { el, filas: [...el.querySelectorAll('.me-sirve div')].map((d) => [d.querySelector('dt')!.textContent, d.querySelector('dd')!.textContent]) };
  };
  it('piel, para qué, qué se siente y cómo se usa, antes de los precios y de Agregar', () => {
    const { el, filas } = ficha('tocobo-cotton-soft-sun-stick', 'seca');
    expect(filas).toEqual([['Piel', 'Todo tipo, también seca'], ['Para qué', 'Protección solar SPF50+ PA++++.'], ['Se siente', 'Acabado mate suave, sin sensación pegajosa.'], ['Se usa', 'Último paso: deslízala por el rostro.']]);
    expect([...el.querySelectorAll('.me-sirve, n-escala, .comprar')].map((x) => x.className || x.tagName)).toEqual(['me-sirve', 'N-ESCALA', 'comprar']);
  });
  it('lo que la ficha no dice no tiene renglón', () => {
    expect(ficha('anua-niacinamide-txa-serum').filas.map(([q]) => q)).toEqual(['Para qué', 'Se usa']);
  });
  it('el aviso de la marca para piel sensible se lee siempre', () => {
    expect(ficha('celimax-retinal-shot-booster').filas[0]).toEqual(['Piel', 'Todo tipo. Con piel sensible, la marca pide probarlo antes en una zona pequeña.']);
  });
});
