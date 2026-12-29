import BELLEZA from '../../../../../public/contenido/belleza.json';
import TIENDA from '../../../../../public/contenido/tienda.json';
import { leerBelleza } from '../../nucleo/validar-contenido';
import { enlazarIngredientes } from './ingredientes';

const { productos } = leerBelleza(BELLEZA);
const biblioteca = TIENDA.ingredientes;

describe('ingredientes de la ficha', () => {
  it('no cambia ni una palabra y solo enlaza los que el producto lleva', () => {
    for (const p of productos) {
      const r = enlazarIngredientes(p, biblioteca);
      expect(r.map((x) => x.texto), p.slug).toEqual(p.ingredientes);
      for (const x of r) if (x.slug) expect(p.ingredientesSlugs, p.slug).toContain(x.slug);
    }
  });
  it('el término que aparece antes manda', () => {
    const r = enlazarIngredientes({ ingredientes: ['Colágeno con ácido hialurónico'], ingredientesSlugs: ['acido-hialuronico', 'colageno'] },
      [{ slug: 'acido-hialuronico', terminos: ['hialuronico'] }, { slug: 'colageno', terminos: ['colageno'] }]);
    expect(r).toEqual([{ texto: 'Colágeno con ácido hialurónico', slug: 'colageno' }]);
  });
});
