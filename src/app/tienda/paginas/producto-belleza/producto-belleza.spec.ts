import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import BELLEZA from '../../../../../public/contenido/belleza.json';
import { BolsaBellezaService } from '../../nucleo/bolsa-belleza.service';
import { ContenidoService } from '../../nucleo/contenido.service';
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
    return { el, f, filas: [...el.querySelectorAll('.me-sirve div')].map((d) => [d.querySelector('dt')!.textContent, d.querySelector('dd')!.textContent]) };
  };
  it('piel, para qué, qué se siente y cómo se usa, antes de los precios y de Agregar', () => {
    const { el, filas } = ficha('tocobo-cotton-soft-sun-stick', 'seca');
    expect(filas).toEqual([['Piel', 'Todo tipo, también seca'], ['Para qué', 'Protección solar SPF50+ PA++++.'], ['Se siente', 'Acabado mate suave, sin sensación pegajosa.'], ['Se usa', 'Último paso: deslízala por el rostro.']]);
    expect([...el.querySelectorAll('.me-sirve, n-tramos, .comprar')].map((x) => x.className || x.tagName)).toEqual(['me-sirve', 'N-TRAMOS', 'comprar']);
  });
  it('el precio de 1 manda; «Llevar 6» completa el pedido de un toque', () => {
    const { el, f } = ficha('tocobo-cotton-soft-sun-stick'), dice = () => el.querySelector('n-tramos')!.textContent!.replace(/[\s\u00a0]+/g, ' ').trim();
    expect(dice()).toMatch(/^S\/ 66 ?cada uno ?Llevar 6: S\/ 61 c\/u ?Llevar 12: S\/ \d+ c\/u/);
    el.querySelector<HTMLButtonElement>('n-tramos button')!.click(); f.detectChanges();
    expect([TestBed.inject(BolsaBellezaService).unidades(), dice().startsWith('S/ 61cada uno, precio desde 6'), el.querySelectorAll('n-tramos button').length]).toEqual([6, true, 1]);
  });
  it('el precio en otras tiendas: solo donde es verdad y a favor, con su enlace a cómo se midió', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-30T12:00:00-05:00') });
    const dice = (x: string) => { const r = ficha(x).el.querySelector('n-otras-tiendas'); const t = r?.textContent?.replace(/\u00a0/g, ' ').trim() ?? ''; TestBed.resetTestingModule(); return t; };
    expect([dice('tocobo-cica-cooling-sun-stick'), dice('anua-niacinamide-txa-serum'), dice('beautyofjoseon-relief-sun')]).toEqual(['En otras tiendas de Perú suele costar S/ 90. 11 avisos vistos el 29/12/2026', '', '']);
    vi.setSystemTime(new Date('2027-03-01T12:00:00-05:00')); expect(dice('tocobo-cica-cooling-sun-stick')).toBe('');
    vi.useRealTimers();
  });
  it('«¿No sabes qué piel tienes?» aparece solo cuando están escritos los pasos del filtro «Tu piel»', () => {
    const { el, f } = ficha('tocobo-cotton-soft-sun-stick'), c = TestBed.inject(ContenidoService);
    const con = (textos: Record<string, string>) => { c['cruda'].update((t) => ({ ...t, paginas: { ...t.paginas, catalogo: { ...t.paginas.catalogo, secciones: t.paginas.catalogo.secciones.map((x) => (x.id === 'piel' ? { ...x, textos } : x)) } } })); f.detectChanges(); return el.querySelector('n-guia-piel')!.textContent!.trim(); };
    expect(con({})).toBe('');
    expect(con({ guia_titulo: 'x', guia_1: 'Lávate.', guia_2: 'Espera.', guia_3: 'Mira.', guia_nota: 'Nota.' })).toBe('¿No sabes qué piel tienes?Lávate.Espera.Mira.Nota.');
    expect(el.querySelector<HTMLDetailsElement>('n-guia-piel details')!.open).toBe(false);
  });
  it('computadora: debajo de la foto grande van las dos que siguen, y cambian con ella', () => {
    const { el, f } = ficha('tocobo-cotton-soft-sun-stick'), van = () => [...el.querySelectorAll('.pista li')].map((l) => l.className);
    expect(van()).toEqual(['vista', 'sigue', 'sigue', '', '']);
    el.querySelectorAll<HTMLButtonElement>('.fotos button')[4].click(); f.detectChanges(); expect(van()).toEqual(['sigue', 'sigue', '', '', 'vista']);
  });
  it('en los 5 que la tienen, la foto en la mano va en segundo lugar', () => {
    for (const x of ['tocobo-cotton-soft-sun-stick', 'skin1004-centella-soothing-cream', 'beautyofjoseon-rice-milk', 'dralthea-345-relief-cream', 'beautyofjoseon-dynasty-cream'])
      expect([x, BELLEZA.productos.find((p) => p.slug === x)!.galeria[0].alt]).toEqual([x, expect.stringMatching(/, en uso$/)]);
  });
  it('lo que la ficha no dice no tiene renglón', () => {
    expect(ficha('anua-niacinamide-txa-serum').filas.map(([q]) => q)).toEqual(['Para qué', 'Se usa']);
  });
  it('el aviso de la marca para piel sensible se lee siempre', () => {
    expect(ficha('celimax-retinal-shot-booster').filas[0]).toEqual(['Piel', 'Todo tipo. Con piel sensible, la marca pide probarlo antes en una zona pequeña.']);
  });
  it('retinol y retinal avisan del embarazo; los demás, no', () => {
    for (const x of ['celimax-retinal-shot-booster', 'centellian24-madeca-cream-time-reverse']) { expect(ficha(x).filas.at(-1)).toEqual(['Precaución', 'Lleva retinol o retinal: si estás embarazada, consulta antes con tu médico.']); TestBed.resetTestingModule(); }
    expect(ficha('beautyofjoseon-relief-sun').filas.map(([q]) => q)).not.toContain('Precaución');
  });
  it('«Se usa con…» trae su rutina en vez de «Combina con»; sin rutina, quedan los sueltos', () => {
    const con = ficha('skin1004-poremizing-deep-cleansing-foam').el;
    expect([con.querySelector('n-rutina h2')?.textContent, con.textContent!.includes('Combina con')]).toEqual(['Se usa con mascarilla de arcilla en barra y protector solar en barra', false]);
    TestBed.resetTestingModule();
    const sin = ficha('beautyofjoseon-rice-milk').el;
    expect([!!sin.querySelector('n-rutina'), sin.textContent!.includes('Combina con')]).toEqual([false, true]);
  });
});
