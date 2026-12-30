import { TestBed } from '@angular/core/testing';
import { InicioComponent } from '../paginas/inicio/inicio.component';
import { ListaBellezaComponent } from '../paginas/catalogo/partes/lista-belleza.component';
import { CompararComponent } from '../paginas/catalogo/partes/comparar.component';
import { ParaEmpezarComponent } from '../ui';
import { CatalogoService } from './catalogo.service';
import { ContenidoService } from './contenido.service';
import { elegir } from './elegir';
import { EnvioService, PROVINCIA } from './envio.service';
import { NO_SE, PielService, rangoPiel } from './piel.service';
import { enConsulta, montar } from './pruebas.ayuda';
import { conRetinoide } from './rutinas';

const prender = () => TestBed.inject(ContenidoService)['cruda'].update((t) => ({ ...t, palancas: { ...t.palancas, ayudaElegir: true } }));
const limpio = (e: Element) => e.textContent!.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
afterEach(() => TestBed.resetTestingModule());

describe('elegir: un producto, solo con las fichas', () => {
  const de = (piel: string | null, cat: string, ahi = false) => { const e = elegir(TestBed.inject(CatalogoService).belleza(), piel, cat, ahi); return e && [e.v.belleza!.slug, e.otro?.v.belleza!.slug ?? null, e.otro?.barato ?? null]; };
  it('sin saber la piel: solo lo que sirve a todas; el de menor precio y otro distinto', () => {
    montar();
    expect(de(NO_SE, 'proteccion-solar')).toEqual(['tocobo-cica-cooling-sun-stick', 'beautyofjoseon-relief-sun', false]);
    expect(de(null, 'proteccion-solar')).toEqual(de(NO_SE, 'proteccion-solar'));
    expect(de(NO_SE, 'limpieza')).toBeNull();
    expect(de(NO_SE, 'cremas')).toEqual(['dralthea-345-relief-cream', 'tocobo-cica-cooling-sun-stick', true]);
    expect(de(NO_SE, 'cremas', true)?.[0]).toBe('dralthea-345-relief-cream');
    expect(de(NO_SE, 'cremas', true)?.[2]).not.toBe(true);
  });
  it('con piel: el que su ficha describe para ella, y uno más barato', () => {
    montar();
    expect(de('grasa', 'proteccion-solar')).toEqual(['beautyofjoseon-matte-sun-stick', 'tocobo-cica-cooling-sun-stick', true]);
    expect(de('seca', 'proteccion-solar')?.[0]).toBe('beautyofjoseon-relief-sun');
    expect(de('mixta', 'limpieza')?.[0]).toBe('skin1004-poremizing-deep-cleansing-foam');
    expect(de('sensible', 'cremas')?.[0]).toBe('skin1004-centella-soothing-cream');
  });
  it('nunca algo que no sirve a esa piel, con retinoide, con aviso de la marca o sin precio', () => {
    montar();
    enConsulta('tocobo-cica-cooling-sun-stick');
    const b = TestBed.inject(CatalogoService).belleza();
    for (const piel of [null, NO_SE, 'grasa', 'mixta', 'normal', 'seca', 'sensible']) for (const c of ['proteccion-solar', 'limpieza', 'cremas', 'serums', 'tonicos', 'mascarillas']) {
      const e = elegir(b, piel, c);
      for (const v of e ? [e.v, ...(e.otro ? [e.otro.v] : [])] : []) {
        const p = v.belleza!;
        expect([rangoPiel(p, piel || NO_SE) < 2, conRetinoide(p), !!p.avisoSensible, v.precio.valor === null], `${piel} ${c} ${p.slug}`).toEqual([true, false, false, false]);
      }
      if (e?.otro?.barato) expect(e.otro.v.precio.valor!).toBeLessThan(e.v.precio.valor!);
    }
  });
});

describe('n-para-empezar', () => {
  const portada = () => {
    const f = TestBed.createComponent(ParaEmpezarComponent), el: HTMLElement = f.nativeElement;
    f.componentRef.setInput('plegado', true); f.detectChanges();
    const toca = (t: string) => { [...el.querySelectorAll('button')].find((b) => limpio(b).startsWith(t))!.click(); f.detectChanges(); };
    return { f, el, toca };
  };
  it('apagado no pinta nada, ni en la portada ni en la lista', () => {
    montar();
    expect(portada().el.childElementCount).toBe(0);
    TestBed.inject(PielService).elegir(NO_SE);
    const l = TestBed.createComponent(ListaBellezaComponent); l.componentRef.setInput('productos', TestBed.inject(CatalogoService).belleza()); l.componentRef.setInput('guia', true); l.detectChanges();
    expect([l.nativeElement.querySelector('n-para-empezar'), !!l.nativeElement.querySelector('.guia n-dos-preguntas')]).toEqual([null, true]);
    const i = TestBed.createComponent(InicioComponent); i.detectChanges();
    expect(i.nativeElement.querySelector('n-para-empezar').childElementCount).toBe(0);
  });
  it('un toque: producto, motivo, total con envío, cuándo se paga y su botón', () => {
    montar(); prender();
    const { f, el, toca } = portada();
    expect(el.querySelector('n-comprar')).toBeNull();
    toca('¿No sabes cuál elegir?');
    expect(limpio(el.querySelector('.que')!)).toContain('Sirve para todo tipo de piel: no hace falta saber la tuya. Es el de menor precio en belleza.');
    expect(limpio(el.querySelector('.cuanto')!)).toBe('S/ 64Con envío: S/ 79 a S/ 94 en Lima, S/ 84 a provincia');
    TestBed.inject(EnvioService).elegir(PROVINCIA); f.detectChanges();
    expect(limpio(el.querySelector('.cuanto')!)).toBe('S/ 64S/ 84 con envío a provincia');
    TestBed.inject(EnvioService).elegir('Miraflores'); f.detectChanges();
    expect(limpio(el.querySelector('.cuanto')!)).toBe('S/ 64S/ 79 con envío a Miraflores');
    expect([...el.querySelectorAll('.metas button')].map(limpio)).toEqual(['Protegerme del sol', 'Hidratar', 'Tono desigual']);
    toca('Hidratar');
    expect(limpio(el.querySelector('.otro')!)).toContain('Más barato:');
    toca('No');
    toca('Brilla en casi todo');
    expect(limpio(el.querySelector('.metas')!)).toContain('Limpiar mi rostro');
    expect(el.querySelector('n-dos-preguntas')).toBeNull();
    toca('Protegerme del sol');
    expect(limpio(el.querySelector('.que')!)).toContain('Controla el sebo. Sirve para piel grasa.');
    el.querySelector<HTMLButtonElement>('.hacer n-comprar button')!.click(); f.detectChanges();
    expect(limpio(el.querySelector('.hacer > a')!)).toBe('Ver bolsa y confirmar');
  });
  it('«¿Cuál elegir?» marca uno, y solo si está prendido', () => {
    montar();
    const ver = () => { const c = TestBed.createComponent(CompararComponent); c.componentRef.setInput('productos', TestBed.inject(CatalogoService).belleza().filter((v) => v.categoria === 'cremas')); c.detectChanges(); return [...c.nativeElement.querySelectorAll('.marca')].map((x: Element) => limpio(x.parentElement!)); };
    expect(ver()).toEqual([]);
    prender();
    expect(ver().length).toBe(1);
    expect(ver()[0]).toContain('345');
  });
  it('en la lista: abierto tras las 2 preguntas o «No lo sé», plegado para los demás y nada de otra categoría', () => {
    montar(); prender();
    const piel = TestBed.inject(PielService), cat = TestBed.inject(CatalogoService);
    const ver = (categoria: string) => {
      const l = TestBed.createComponent(ListaBellezaComponent); l.componentRef.setInput('productos', cat.belleza()); l.componentRef.setInput('guia', true); l.componentRef.setInput('categoria', categoria); l.detectChanges();
      const el: HTMLElement = l.nativeElement; return !el.querySelector('n-para-empezar') ? 'no' : el.querySelector('.uno') ? 'abierto' : 'plegado';
    };
    expect([ver(''), ver('cremas')]).toEqual(['plegado', 'no']);
    piel.elegir('mixta');
    expect([ver(''), ver('cremas')]).toEqual(['plegado', 'no']);
    piel.guiada.set(true);
    expect([ver(''), ver('cremas'), ver('tonicos')]).toEqual(['abierto', 'abierto', 'abierto']);
    piel.elegir(NO_SE);
    expect([ver(''), ver('cremas'), ver('limpieza')]).toEqual(['abierto', 'abierto', 'no']);
  });
});
