import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { BuscadorService } from './buscador.service';
import { CatalogoService } from './catalogo.service';
import { ContenidoService } from './contenido.service';
import { aDosErrores, aUnError, interpretar, loQueFalta, suena } from './consulta';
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
  /** Perfumes con notas, como en el panel; encargo cerrado y solo el 11 y el 12 en stock. */
  const conFicha = () => {
    montar({ abierto: false, stock: { 11: 1, 12: 2 }, productos: of([
      perfume(10, { name: 'Yara Moi', category: 'women', olfactiveFamily: 'dulce', notesTop: 'pear,pink_pepper', notesBase: 'vanilla,musk', occasion: 'noche', seasons: 'invierno' }),
      perfume(11, { name: 'Yara Tous', category: 'women', olfactiveFamily: 'floral', notesTop: 'mango,coconut', notesMiddle: 'jasmine', notesBase: 'vanilla', occasion: 'dia', seasons: 'verano' }),
      perfume(12, { name: 'Club De Nuit Intense', brand: 'Armaf', category: 'men', olfactiveFamily: 'frutal', notesTop: 'lemon,bergamot', notesMiddle: 'birch', notesBase: 'vanilla', occasion: 'versatil' }),
      perfume(13, { name: 'Asad Bourbon', category: 'unisex', olfactiveFamily: 'especiado', notesTop: 'lavender', notesMiddle: 'cocoa', occasion: 'noche' }),
      perfume(14, { name: 'Lion Heart M', type: 'Men EDP', brand: 'Armaf', category: 'unisex', olfactiveFamily: 'dulce', notesBase: 'honey', occasion: 'noche' }),
      perfume(15, { name: 'Sin Ficha', brand: 'Bharara', category: undefined, notesTop: undefined }),
      perfume(16, { name: '9 PM', brand: 'Afnan', category: 'women', olfactiveFamily: 'frutal', notesTop: 'apple' }),
    ]) });
    const b = TestBed.inject(BuscadorService), c = TestBed.inject(CatalogoService);
    return (t: string) => { b.escribir(t); return { b, lista: c.buscar(t), slugs: c.buscar(t).map((v) => v.belleza?.slug ?? v.clave), ids: c.buscar(t).map((v) => v.perfume?.id) }; };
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
    const q = conFicha();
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
  it('«pro»: productos primero y las páginas después; con la palabra entera, la página arriba', () => {
    const q = abrir();
    let r = q('pro');
    expect(r.lista[0].categoria).toBe('proteccion-solar');
    expect(r.b.paginas()).toEqual([]);
    expect(r.b.sugerencias()[0].nombre).toBe('Protección solar');
    expect(r.b.otrasPaginas().map((a) => a.nombre)).toContain('Promociones');
    r = q('promociones');
    expect(r.b.paginas().map((a) => a.nombre)).toEqual(['Promociones']);
    expect(q('cuánto cuesta el envío').b.paginas()[0].nombre).toBe('Envíos');
  });
  it('cambios y devoluciones llevan a su parte de Ayuda', () => {
    const q = abrir();
    for (const t of ['devoluciones', 'devolver', 'cambio', 'garantía', 'me llegó roto']) {
      const r = q(t);
      expect(r.rutas[0], t).toBe('/ayuda#si-algo-sale-mal');
      expect(r.b.aviso(), t).toBe('');
    }
    expect(q('cambiar pedido').b.paginas()[0].nombre).toBe('Mi pedido');
  });
  it('más errores en palabras largas, sin confundir las que se parecen', () => {
    const q = abrir();
    for (const [mal, bien] of [['nianacimida', 'niacinamida'], ['blokeador', 'bloqueador'], ['mascariya', 'mascarilla'], ['sentella', 'centella'], ['yaluronico', 'hialuronico']]) {
      expect(q(mal).slugs, mal).toEqual(q(bien).slugs);
      expect(q(bien).slugs.length, bien).toBeGreaterThan(0);
    }
    expect([suena('blokeador') === suena('bloqueador'), aDosErrores('nianacimida', 'niacinamida'), aDosErrores('bloqueadro', 'bloqueador')]).toEqual([true, true, true]);
    // Parecidas, pero son otra cosa: cortas, con otro comienzo o con más de dos cambios.
    expect([aDosErrores('retinal', 'pantenol'), aDosErrores('rutina', 'retinal'), aDosErrores('proteccion', 'promocion'), aDosErrores('delineador', 'limpiador')]).toEqual([false, false, false, false]);
    expect(q('retinal').slugs).not.toEqual(q('retinol').slugs);
    for (const t of ['shampoo', 'delineador', 'exfoliante', 'desodorante', 'bronceador', 'cuerpo', 'manos', 'cejas', 'barba', 'blanqueador dental']) expect(q(t).slugs, t).toEqual([]);
  });
  it('perfumes: el aroma y para quién salen de su ficha, y lo que se compra hoy va primero', () => {
    const q = conFicha();
    let r = q('perfume dulce mujer');
    expect(r.ids).toEqual([11, 10, 13]); // el 13 es unisex y lleva cacao
    expect(r.b.aclaracion()).toBe('Buscamos «notas dulces».');
    expect(q('perfume dulce').ids).toEqual(expect.arrayContaining([10, 11, 12, 13, 14]));
    expect(q('perfume dulce').ids.slice(0, 2).sort()).toEqual([11, 12]);
    // Entre los cerrados, primero los que su ficha marca como dulces.
    expect(q('perfume dulce').ids.slice(2)).toEqual([10, 14, 13]);
    expect(q('perfume fresco').ids).toEqual([12, 13]);
    expect(q('perfume amaderado').ids).toEqual([12]);
    expect(q('perfume de coco').ids).toEqual([11]); // «cocoa» es cacao
    expect(q('perfume para la noche').ids).toEqual([12, 10, 13, 14]);
    // Unisex sirve a los dos, salvo que su nombre o su tipo digan «Men»; sin `category`, no se supone nada.
    expect(q('perfume mujer').ids).toEqual([11, 10, 16, 13]);
    expect(q('perfume hombre').ids).toEqual([12, 14, 13]);
    expect(q('perfume unisex').ids).toEqual([13, 14]);
    r = q('yara');
    expect(r.ids).toEqual([11, 10]);
    expect(q('9pm').ids).toEqual([16]);
  });
  it('si no hay justo eso, lo dice y muestra lo más cercano', () => {
    const q = conFicha();
    let r = q('perfume dior');
    expect(r.b.aviso()).toBe('No encontramos «perfume dior» tal cual. Esto es lo más parecido.');
    expect(r.lista.every((v) => v.tipo === 'perfume')).toBe(true);
    r = q('crema de noche');
    expect(r.b.aviso()).toContain('No encontramos');
    expect(r.lista[0].categoria).toBe('cremas');
    // Una palabra suelta de la descripción no alcanza («frejol rojo»).
    expect(q('labial rojo').b.sinResultados()).toBe(true);
    for (const t of ['perfume dulce', 'crema', 'tocobo', 'skin 1004']) expect(q(t).b.aviso(), t).toBe('');
  });
  it('las letras cortas valen al empezar una palabra', () => {
    const q = conFicha();
    expect(q('pera').ids).toEqual([10]); // no «recupera» ni «temperatura»
    expect(q('skin 1004').slugs).toEqual(q('skin1004').slugs);
  });
  it('a igual coincidencia, primero el que es de esa categoría', () => {
    const q = abrir();
    // Hay protectores «en crema»: van después de las cremas.
    for (const t of ['crema hidratante', 'crema para piel seca']) expect(q(t).lista[0].categoria, t).toBe('cremas');
    expect(q('serum').lista[0].categoria).toBe('serums');
  });
  it('marca lo que falta por escribir', () => {
    expect(loQueFalta('Protección solar', 'pro')).toEqual(['', 'Pro', 'tección solar']);
    expect(loQueFalta('Protección solar', 'proteccion s')).toEqual(['', 'Protección s', 'olar']);
    expect(loQueFalta('Ácido hialurónico', 'hial')).toEqual(['Ácido ', 'hial', 'urónico']);
    expect([loQueFalta('Protección solar', 'olar'), loQueFalta('Cremas', '')]).toEqual([null, null]);
  });
  it('sin diccionario sigue siendo una búsqueda simple', () => {
    expect(interpretar('Protector de  la Niña')).toMatchObject({ texto: 'protector de la nina', paginas: [], entendido: '' });
    expect(interpretar('')).toMatchObject({ texto: '', ideas: [] });
  });
});
