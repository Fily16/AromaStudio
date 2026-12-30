import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { BuscadorService } from './buscador.service';
import { CatalogoService } from './catalogo.service';
import { ContenidoService } from './contenido.service';
import { aUnError, interpretar } from './consulta';
import { VistaIndexada } from './filtros';
import { montar, perfume } from './pruebas.ayuda';

afterEach(() => TestBed.resetTestingModule());

describe('buscador que entiende', () => {
  const abrir = () => {
    montar({ productos: of([
      perfume(1, { name: 'Yara', category: 'women' }), perfume(2, { name: '9 PM Rebel', brand: 'Afnan', category: 'men' }),
      perfume(3, { name: 'Club De Nuit Intense', brand: 'Armaf', category: 'men' }),
    ]) });
    const b = TestBed.inject(BuscadorService), c = TestBed.inject(CatalogoService);
    return (t: string) => {
      b.escribir(t);
      return { b, lista: c.buscar(t), slugs: c.buscar(t).map((v) => v.belleza?.slug ?? v.clave), rutas: b.atajos().map((a) => a.ruta[0] + (a.ancla ? `#${a.ancla}` : '')) };
    };
  };
  const datos = (v: VistaIndexada) => v.belleza!.datos.join(' ').toLowerCase();

  it('las 8 búsquedas que fallaban', () => {
    const q = abrir();
    // 1. bloqueador: los 6 protectores primero, y su categoría.
    let r = q('bloqueador');
    expect(r.lista.slice(0, 6).every((v) => v.categoria === 'proteccion-solar')).toBe(true);
    expect(r.b.atajos()[0]).toMatchObject({ tipo: 'categoria', ruta: ['/categoria', 'proteccion-solar'] });
    expect(r.b.aclaracion()).toBe('Buscamos «protector solar».');
    // 2. protector piel grasa: solo el que su ficha lo dice (o es para todo tipo de piel).
    r = q('protector piel grasa');
    expect(r.slugs).toEqual(['tocobo-cica-cooling-sun-stick', 'tocobo-cotton-soft-sun-stick', 'beautyofjoseon-relief-sun', 'beautyofjoseon-matte-sun-stick', 'celimax-pore-dark-spot-sunscreen', 'skin1004-hyalu-cica-sun-serum']);
    // 3. manchas: solo fichas o nombres que lo mencionan.
    r = q('manchas');
    expect(r.slugs).toContain('anua-niacinamide-txa-serum');
    for (const v of r.lista) expect(`${v.nombre.toLowerCase()} ${datos(v)}`).toMatch(/manchas|dark spot|tono desigual|marcas/);
    // 4. acne: lo que la ficha dice de poros o sebo, y se aclara qué se buscó.
    r = q('acne');
    expect(r.lista.length).toBeGreaterThan(2);
    for (const v of r.lista) expect(datos(v)).toMatch(/poros|sebo/);
    expect(r.b.aclaracion()).toBe('Buscamos «poros» o «sebo».');
    // 5. mascarila, con una letra de menos.
    r = q('mascarila');
    expect(r.slugs[0]).toBe('skin1004-poremizing-clay-stick-mask');
    expect(r.b.aclaracion()).toBe('Buscamos «mascarilla».');
    // 6, 7 y 8: llevan a su página, sin mensaje de «no encontramos».
    for (const [t, ruta] of [['caja', '/ayuda'], ['envio', '/ayuda#envios'], ['cuanto cuesta', '/mayorista#precios'], ['mayorista', '/mayorista']]) {
      r = q(t);
      expect(r.rutas, t).toContain(ruta);
      expect(r.b.sinResultados(), t).toBe(false);
    }
  });
  it('tildes, mayúsculas, signos y plurales dan lo mismo', () => {
    const q = abrir();
    for (const [a, b] of [['ENVÍO', 'envios'], ['¿Cuánto cuesta?', 'cuanto cuesta'], ['acné', 'acne'], ['Bloqueadores', 'bloqueador'], ['serums', 'sérum'], ['cajas', 'caja'], ['pieles grasas', 'piel grasa']]) {
      const x = q(a), y = q(b);
      expect([x.slugs, x.rutas], a).toEqual([y.slugs, y.rutas]);
      expect(x.slugs.length + x.rutas.length, a).toBeGreaterThan(0);
    }
  });
  it('la piel sale solo de la ficha', () => {
    const q = abrir();
    for (const piel of ['grasa', 'mixta', 'normal', 'seca', 'sensible']) {
      const r = q(`piel ${piel}`);
      expect(r.lista.length, piel).toBeGreaterThan(0);
      for (const v of r.lista) expect(v.belleza!.piel.includes(piel) || v.belleza!.piel.includes('todo tipo'), v.clave).toBe(true);
      // Primero la que nombra esa piel; después las de «todo tipo».
      expect(r.lista[0].belleza!.piel).toContain(piel);
    }
  });
  it('pregunta y producto juntos: la página y el producto', () => {
    const r = abrir()('cuánto cuesta el protector solar');
    expect(r.rutas[0]).toBe('/mayorista#precios');
    expect(r.lista[0].categoria).toBe('proteccion-solar');
  });
  it('perfumes: tipeo, género y palabras de relleno', () => {
    const q = abrir();
    expect(q('perfumes para hombre').slugs).toEqual(['perfume:2', 'perfume:3']);
    expect(q('perfume de mujer').slugs).toEqual(['perfume:1']);
    expect(q('club nuit').slugs).toEqual(['perfume:3']);
    expect(q('rebell').slugs).toEqual(['perfume:2']);
    expect(q('9 pm').slugs[0]).toBe('perfume:2');
  });
  it('sin resultados: ofrece el catálogo y WhatsApp', () => {
    const r = abrir()('zapatilla roja');
    expect([r.b.sinResultados(), r.b.total(), r.b.aclaracion()]).toEqual([true, 0, '']);
    expect(r.rutas).toEqual(['/catalogo', '/contacto']);
    expect(decodeURIComponent(r.b.whatsapp())).toContain('Busco zapatilla roja.');
  });
  it('el origen se ignora: no se anuncia, pero tampoco deja sin resultados', () => {
    const q = abrir();
    expect(q('crema coreana').slugs).toEqual(q('crema').slugs);
    expect(q('crema').slugs.length).toBeGreaterThan(0);
  });
  it('tolera un solo error y no inventa parecidos', () => {
    expect([aUnError('serun', 'serum'), aUnError('serm', 'serum'), aUnError('seruum', 'serum'), aUnError('esrum', 'serum')]).toEqual([true, true, true, true]);
    expect([aUnError('serum', 'serum'), aUnError('crema', 'serum'), aUnError('seerumm', 'serum')]).toEqual([false, false, false]);
    const q = abrir();
    expect(q('zzz').slugs).toEqual([]);
    expect(q('niasinamida').slugs).toEqual(q('niacinamida').slugs);
    expect(q('enbio').rutas).toContain('/ayuda#envios');
  });
  it('cada sinónimo encuentra algo y ninguno promete de más', () => {
    const q = abrir();
    const s = TestBed.inject(ContenidoService).seccion('buscador', 'sinonimos');
    for (const i of s.items.filter((x) => x.texto)) for (const t of i.titulo.split(',')) expect(q(t).lista.length, t).toBeGreaterThan(0);
    expect(JSON.stringify(s)).not.toMatch(/\bcura|elimina|previene/i);
  });
  it('cada página del buscador existe y se encuentra con todas sus palabras', () => {
    const q = abrir();
    for (const i of TestBed.inject(ContenidoService).seccion('buscador', 'paginas').items) {
      for (const t of i.texto.split(',')) expect(q(t).b.atajos().map((a) => a.nombre), t).toContain(i.titulo);
    }
  });
  it('sin diccionario sigue siendo una búsqueda simple', () => {
    expect(interpretar('Protector de  la Niña')).toMatchObject({ texto: 'protector de la nina', paginas: [], entendido: '' });
    expect(interpretar('')).toMatchObject({ texto: '', ideas: [] });
  });
});
