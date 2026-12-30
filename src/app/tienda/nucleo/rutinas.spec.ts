import { TestBed } from '@angular/core/testing';
import TIENDA from '../../../../public/contenido/tienda.json';
import RUTINAS from '../../../../public/contenido/rutinas.json';
import { RutinaComponent } from '../paginas/rutinas/partes/rutina.component';
import { porMedida } from '../paginas/catalogo/partes/comparar.component';
import { pielEnTarjeta } from '../ui';
import { BolsaService } from './bolsa.service';
import { ContenidoService } from './contenido.service';
import { EnvioService, PROVINCIA } from './envio.service';
import { enConsulta, montar } from './pruebas.ayuda';
import { RutinasService, leerRutinas, motivoIncompatible } from './rutinas';

const p = (slug: string) => TestBed.inject(ContenidoService).producto(slug)!;
const RETINAL = 'celimax-retinal-shot-booster', SOL = 'beautyofjoseon-relief-sun', MADECA = 'centellian24-madeca-cream-time-reverse', TONICO = 'beautyofjoseon-rice-milk';

describe('rutinas.json', () => {
  it('se lee sin avisos y todas las que trae se pueden vender', () => {
    montar();
    const l = leerRutinas(RUTINAS), s = TestBed.inject(RutinasService);
    expect(l.avisos).toEqual([]);
    expect(l.rutinas.length).toBeGreaterThanOrEqual(4);
    expect(s.todas().map((r) => r.slug)).toEqual(l.rutinas.map((r) => r.slug));
    for (const r of s.todas()) expect(motivoIncompatible(r.piezas.map((x) => x.v.belleza!), r.para)).toBe('');
  });
  it('omite lo que no tiene nombre, está repetido o no lleva 2 o 3 productos distintos', () => {
    const una = { slug: 'a', nombre: 'A', productos: [{ slug: 'x' }, { slug: 'y' }] };
    const r = leerRutinas({ rutinas: [una, una, { ...una, slug: 'b', nombre: '' }, { ...una, slug: 'c', productos: [{ slug: 'x' }] }, { ...una, slug: 'd', productos: [{ slug: 'x' }, { slug: 'x' }] }, { ...una, slug: 'e', visible: false }, 7] });
    expect([r.rutinas.map((x) => x.slug), r.avisos.length]).toEqual([['a'], 5]);
    expect(leerRutinas(null).rutinas).toEqual([]);
  });
  it('nada incompatible: el retinal pide protector, no va con otro retinoide, ni en regalo ni en piel sensible', () => {
    montar();
    expect(motivoIncompatible([p(RETINAL), p(TONICO)], '')).toContain('sin protector');
    expect(motivoIncompatible([p(RETINAL), p(MADECA), p(SOL)], '')).toContain('dos productos');
    expect(motivoIncompatible([p(RETINAL), p(SOL)], '')).toBe('');
    expect(motivoIncompatible([p(RETINAL), p(SOL)], 'regalo')).toContain('regalar');
    expect(motivoIncompatible([p(MADECA), p(SOL)], 'sensible')).toContain('piel sensible');
    expect(motivoIncompatible([p('skin1004-poremizing-deep-cleansing-foam'), p(SOL)], 'sensible')).toContain('no indica piel sensible');
    expect(motivoIncompatible([p('anua-niacinamide-txa-serum'), p(SOL)], 'regalo')).toContain('todo tipo');
  });
  it('si un producto deja de venderse, su rutina no sale', () => {
    montar();
    const s = TestBed.inject(RutinasService), con = s.todas().filter((r) => r.piezas.some((x) => x.v.belleza!.slug === SOL)).length, antes = s.todas().length;
    enConsulta(SOL);
    expect(s.todas().length).toBe(antes - con);
  });
  it('elige por piel: nunca un regalo, y en piel sensible solo la hecha para ella', () => {
    montar();
    const s = TestBed.inject(RutinasService);
    expect(['grasa', 'seca', 'sensible', null].map((x) => s.paraPiel(x)?.slug)).toEqual(['basica', 'limpiar-y-proteger', 'piel-sensible', undefined]);
    expect(s.deCategoria('serums', 'seca')?.piezas.some((x) => x.v.categoria === 'serums')).toBe(true);
    expect(s.deCategoria('serums', 'sensible')).toBeNull();
  });
  it('el envío sale de envios.json: 149, 199 o nunca', () => {
    montar();
    const s = TestBed.inject(RutinasService), e = TestBed.inject(EnvioService), sin = (t: string) => t.replace(/\u00a0/g, ' ');
    expect([148, 149, 199].map((n) => s.fraseEnvio(n))).toEqual(['Envío aparte.', 'Envío gratis a 33 distritos de Lima y Callao.', 'Envío gratis a 43 distritos de Lima y Callao.']);
    e.elegir('Ventanilla');
    expect([sin(s.fraseEnvio(182)), s.fraseEnvio(199)]).toEqual(['Te faltan S/ 17 para el envío gratis a Ventanilla.', 'Envío gratis a Ventanilla.']);
    e.elegir('Ancón');
    expect(s.fraseEnvio(500)).toBe('');
    e.elegir(PROVINCIA);
    expect(sin(s.fraseEnvio(500))).toBe('Envío aparte, S/ 20.');
  });
});

describe('n-rutina', () => {
  const ver = () => {
    const f = TestBed.createComponent(RutinaComponent), el: HTMLElement = f.nativeElement;
    f.componentRef.setInput('rutina', TestBed.inject(RutinasService).todas().find((r) => r.slug === 'poros-y-sebo')!);
    f.detectChanges();
    const boton = (t: string) => [...el.querySelectorAll('button')].filter((b) => b.textContent!.trim().startsWith(t));
    return { boton, texto: () => el.textContent!.replace(/[\s\u00a0]+/g, ' '), tocar: (b: HTMLElement) => { b.click(); f.detectChanges(); } };
  };
  it('el total es la suma, sin descuento, y un toque agrega los 3', () => {
    montar();
    const v = ver(), b = TestBed.inject(BolsaService);
    expect(v.texto()).toContain('Total de 3 productosS/ 241');
    v.tocar(v.boton('Agregar los 3')[0]);
    expect([b.belleza.unidades(), b.belleza.total()]).toEqual([3, 241]);
    expect([v.boton('Agregar').length, v.texto().includes('Ya están en tu bolsa')]).toEqual([0, true]);
  });
  it('se puede quitar uno y volver a ponerlo; el último no', () => {
    montar();
    const v = ver(), b = TestBed.inject(BolsaService);
    v.tocar(v.boton('Quitar')[1]);
    expect([v.texto().includes('Total de 2 productosS/ 157'), v.boton('Poner').length]).toEqual([true, 1]);
    v.tocar(v.boton('Quitar')[0]);
    expect((v.boton('Quitar')[0] as HTMLButtonElement).disabled).toBe(true);
    v.tocar(v.boton('Poner')[0]);
    v.tocar(v.boton('Agregar los 2')[0]);
    expect(b.belleza.unidades()).toBe(2);
  });
  it('no repite lo que ya está en la bolsa', () => {
    montar();
    const b = TestBed.inject(BolsaService);
    b.belleza.agregar('skin1004-poremizing-clay-stick-mask', 2);
    const v = ver();
    v.tocar(v.boton('Agregar los 2 que faltan')[0]);
    expect([b.belleza.unidades(), b.belleza.cantidadDe('skin1004-poremizing-clay-stick-mask')]).toEqual([4, 2]);
  });
});

describe('portada, ficha y bolsa dicen lo mismo', () => {
  it('los motivos de la portada usan las frases de «n-compromisos»', () => {
    const t = TIENDA.textos, i = TIENDA.paginas.inicio.secciones.find((s) => s.id === 'portada')!.items!, de = (id: string) => i.find((x) => x.id === id)!;
    expect([de('original').titulo, `${de('entregados').texto}.`]).toEqual([t.sello_original, t.entregados]);
    expect(de('lima').texto.split(' · ').filter((x) => [t.sello_recibir, t.sello_mal].includes(x))).toHaveLength(2);
    expect(t.sello_mal_provincia.startsWith(de('provincia').texto.split(' · ').at(-1)!)).toBe(true);
    // El mismo peso: tantos renglones para Lima como para provincia.
    expect([de('lima'), de('provincia')].map((x) => x.texto.split(' · ').length)).toEqual([4, 4]);
  });
  it('el regalo ofrece primero los sueltos, y el retinal avisa del embarazo', () => {
    montar();
    const texto = (slug: string) => {
      const f = TestBed.createComponent(RutinaComponent);
      f.componentRef.setInput('rutina', TestBed.inject(RutinasService).todas().find((r) => r.slug === slug)!); f.detectChanges();
      return (f.nativeElement as HTMLElement).textContent!.replace(/[\s\u00a0]+/g, ' ');
    };
    const regalo = texto('para-regalar');
    expect(regalo.indexOf('Ver regalos hasta S/ 100')).toBeGreaterThan(0);
    expect(regalo.indexOf('Ver regalos hasta S/ 100')).toBeLessThan(regalo.indexOf('O dos para usar juntos'));
    expect([texto('lineas-finas').includes('si estás embarazada'), regalo.includes('embarazada')]).toEqual([true, false]);
  });
  it('la básica va primero, cuesta S/ 149, llega al envío gratis y sus dos fichas comparten piel', () => {
    montar();
    const s = TestBed.inject(RutinasService), b = s.todas()[0];
    expect([b.slug, b.total, b.pieles, s.fraseEnvio(b.total)]).toEqual(['basica', 149, ['grasa', 'mixta', 'normal'], 'Envío gratis a 33 distritos de Lima y Callao.']);
    expect(s.deCategoria('limpieza', null)?.slug).toBe('basica');
    const precios = s.todas().filter((r) => r.para !== 'regalo').map((r) => r.total);
    expect(precios).toEqual([...precios].sort((x, y) => x - y));
  });
  it('«Empieza con uno» agrega solo el de menor precio, nunca el retinal, y desaparece', () => {
    montar();
    const f = TestBed.createComponent(RutinaComponent), el: HTMLElement = f.nativeElement, s = TestBed.inject(RutinasService), b = TestBed.inject(BolsaService);
    for (const r of s.todas()) { f.componentRef.setInput('rutina', r); f.detectChanges(); expect(el.querySelector('.uno')!.textContent).not.toMatch(/retinal/i); }
    f.componentRef.setInput('rutina', s.todas()[0]); f.detectChanges();
    el.querySelector<HTMLButtonElement>('.uno')!.click(); f.detectChanges();
    expect([b.belleza.unidades(), b.belleza.total(), el.querySelector('.uno')]).toEqual([1, 66, null]);
  });
  it('la rutina de cada ficha: nunca la de regalo, y con una piel elegida, solo si le sirve', () => {
    montar();
    const s = TestBed.inject(RutinasService);
    expect([s.deProducto(RETINAL, null)?.slug, s.deProducto(RETINAL, 'sensible'), s.deProducto(TONICO, null)]).toEqual(['lineas-finas', null, null]);
  });
});

describe('comparar en la lista', () => {
  it('dice la piel como la ficha y el precio por ml o gramo', () => {
    expect([['todo tipo'], ['grasa', 'normal', 'mixta'], ['seca', 'mixta'], []].map(pielEnTarjeta)).toEqual(['Todo tipo de piel', 'Piel grasa, normal y mixta', 'Piel seca y mixta', '']);
    const de = (valor: number | null, tamano: string) => porMedida({ precio: { valor } as never, tamano }).replace(/\u00a0/g, ' ');
    expect([de(74, '50 ml'), de(64, '18 g'), de(null, '50 ml'), de(74, '')]).toEqual(['S/ 148.00 por 100 ml', 'S/ 35.56 por 10 g', '', '']);
  });
});
