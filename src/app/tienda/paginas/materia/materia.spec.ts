import { describe, expect, it } from 'vitest';
import BELLEZA from '../../../../../public/contenido/belleza.json';
import aceite from '../../../../../public/escenas/textura-aceite/escena.json';
import arcilla from '../../../../../public/escenas/textura-arcilla/escena.json';
import barra from '../../../../../public/escenas/textura-barra/escena.json';
import capsulas from '../../../../../public/escenas/textura-capsulas/escena.json';
import crema from '../../../../../public/escenas/textura-crema/escena.json';
import espuma from '../../../../../public/escenas/textura-espuma/escena.json';
import gota from '../../../../../public/escenas/textura-gota/escena.json';
import leche from '../../../../../public/escenas/textura-leche/escena.json';
import { ImagenEditable, VistaProducto } from '../../nucleo/modelos';
import { siguienteTextura } from '../texturas/sala';
import { leerRender } from '../arma-tu-caja/cajas-render.service';
import { claseTitulo, enlazarIngredientes, fotoTextura, porDentro, portadaTextura } from './materia';

const foto = (src: string, alt: string): ImagenEditable => ({ src, alt, ancho: 1000, alto: 1000 });
const vista = (slug: string, textura: string, galeria: ImagenEditable[]) =>
  ({ clave: `belleza:${slug}`, imagen: foto('recorte.webp', slug), belleza: { slug, textura, galeria } }) as unknown as VistaProducto;

describe('ingredientes de la ficha', () => {
  const biblioteca = [{ slug: 'niacinamida', terminos: ['niacinamida'] }, { slug: 'arroz', terminos: ['arroz'] }, { slug: 'colageno', terminos: ['colageno'] }];
  it('enlaza sin cambiar el texto y sin inventar enlaces', () => {
    const r = enlazarIngredientes({ ingredientes: ['Niacinamida 10 %', 'Colágeno con arroz', 'Aceites vegetales'], ingredientesSlugs: ['niacinamida', 'arroz', 'colageno'] }, biblioteca);
    expect(r).toEqual([{ texto: 'Niacinamida 10 %', slug: 'niacinamida' }, { texto: 'Colágeno con arroz', slug: 'colageno' }, { texto: 'Aceites vegetales', slug: null }]);
  });
  it('no enlaza un ingrediente que el producto no declara', () => {
    expect(enlazarIngredientes({ ingredientes: ['Niacinamida'], ingredientesSlugs: [] }, biblioteca)[0].slug).toBeNull();
  });
  it('empareja el único que sobra de cada lado, y no adivina si sobran más', () => {
    const b = [...biblioteca, { slug: 'aceites-vegetales', terminos: ['aceites vegetales'] }];
    const f = (ingredientes: string[]) => enlazarIngredientes({ ingredientes, ingredientesSlugs: ['arroz', 'aceites-vegetales'] }, b).map((x) => x.slug);
    expect(f(['Arroz', 'Aceites de oliva y rosa'])).toEqual(['arroz', 'aceites-vegetales']);
    expect(f(['Arroz', 'Aceites de oliva y rosa', 'Otra cosa'])).toEqual(['arroz', null, null]);
  });
});

describe('fotos de textura', () => {
  it('toma la última foto marcada como textura', () => {
    expect(fotoTextura({ galeria: [foto('1', 'de frente'), foto('2', 'textura del producto'), foto('3', 'textura del producto')] })?.src).toBe('3');
    expect(fotoTextura({ galeria: [foto('1', 'de frente')] })).toBeNull();
  });
  it('portada: la elegida, otra foto de textura, el envase o nada', () => {
    const elegida = vista('beautyofjoseon-dynasty-cream', 'crema', [foto('x/galeria-3.webp', 'textura del producto')]);
    expect(portadaTextura('crema', [elegida])?.modo).toBe('llenar');
    expect(portadaTextura('crema', [vista('a', 'crema', [foto('t.webp', 'textura del producto')])])?.imagen.src).toBe('t.webp');
    expect(portadaTextura('crema', [vista('a', 'crema', [])])?.modo).toBe('envase');
    expect(portadaTextura('crema', [])).toBeNull();
  });
  it('la sala da la vuelta en los dos sentidos', () => {
    expect(siguienteTextura(['a', 'b', 'c'], 'c', 1)).toBe('a');
    expect(siguienteTextura(['a', 'b', 'c'], 'a', -1)).toBe('c');
    expect(siguienteTextura([], 'a', 1)).toBeNull();
  });
  it('los nombres largos bajan un tamaño', () => { expect(claseTitulo('Dynasty Cream')).toBe('n-t1'); expect(claseTitulo('Tone Brightening Capsule Ampoule')).toBe('n-t2'); });
});

describe('por dentro de la ficha', () => {
  const conFoto = [foto('t', 'textura del producto')], sinFoto = [foto('1', 'de frente')];
  it('escena solo en su tono; si no, foto oficial; si no, nada', () => {
    expect(porDentro({ tono: '#5FC46F', galeria: conFoto }, '#5fc46f')).toBe('escena');
    expect(porDentro({ tono: '#45A6E0', galeria: conFoto }, '#5FC46F')).toBe('foto');
    expect(porDentro({ tono: '#45A6E0', galeria: sinFoto }, '#5FC46F')).toBe('');
    expect(porDentro({ tono: '#45A6E0', galeria: sinFoto }, undefined)).toBe('');
  });
  it('las fichas publicadas cumplen la regla', () => {
    const fondos: Record<string, string> = Object.fromEntries(Object.entries({ aceite, arcilla, barra, capsulas, crema, espuma, gota, leche }).map(([k, e]) => [k, e.fondo]));
    const r = BELLEZA.productos.map((p) => ({ p, ve: porDentro(p as never, fondos[p.textura]) }));
    for (const { p, ve } of r) if (ve === 'escena') expect(fondos[p.textura].toUpperCase(), p.slug).toBe(p.tono.toUpperCase());
    expect(r.filter((x) => !x.ve).map((x) => x.p.slug)).toEqual(['tocobo-cotton-soft-sun-stick', 'skin1004-tone-brightening-ampoule']);
  });
});

describe('render de la caja', () => {
  const e = { x: 10, y: 10, ancho: 5, alto: 5 };
  const bueno = { ancho: 1300, alto: 2000, abierta: 'a.webp', cerrada: 'c.webp', espacios: Array(6).fill(e) };
  it('lo acepta solo si trae todos los espacios', () => {
    expect(leerRender(bueno, 6, 'b/')).toMatchObject({ abierta: 'b/a.webp', cerrada: 'b/c.webp' });
    expect(leerRender(bueno, 12, 'b/')).toBeNull();
    expect(leerRender({ ...bueno, espacios: Array(6).fill({ ...e, x: null }) }, 6, 'b/')).toBeNull();
    expect(leerRender(null, 6, 'b/')).toBeNull();
  });
});
