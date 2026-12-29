import { IngredienteVista, ProductoBelleza } from '../../nucleo/modelos';
import { normalizar } from '../../nucleo/texto';

/** Un ingrediente tal como lo escribe la ficha, con su filtro del catálogo si existe. */
export interface IngredienteDeFicha { texto: string; slug: string | null }

/** Une cada ingrediente de la ficha («Niacinamida 10 %») con la lista de ingredientes de la tienda. Nunca cambia el texto de la ficha. */
export function enlazarIngredientes(p: Pick<ProductoBelleza, 'ingredientes' | 'ingredientesSlugs'>, biblioteca: Pick<IngredienteVista, 'slug' | 'terminos'>[]): IngredienteDeFicha[] {
  const suyos = biblioteca.filter((i) => p.ingredientesSlugs.includes(i.slug));
  const r = p.ingredientes.map((texto) => {
    const t = normalizar(texto);
    // El término que aparece antes en la frase manda («Colágeno con ácido hialurónico» → colágeno).
    const hallados = suyos.map((i) => ({ slug: i.slug, en: Math.min(...i.terminos.map((x) => { const n = t.indexOf(normalizar(x)); return n < 0 ? Infinity : n; })) }))
      .filter((x) => x.en < Infinity).sort((a, b) => a.en - b.en);
    return { texto, slug: hallados[0]?.slug ?? null };
  });
  // La ficha puede nombrarlo con otras palabras («Aceites de bergamota, girasol…»): si sobra uno de cada lado, son el mismo.
  const sueltos = r.filter((x) => !x.slug), libres = suyos.filter((i) => !r.some((x) => x.slug === i.slug) && !i.terminos.some((t) => p.ingredientes.some((x) => normalizar(x).includes(normalizar(t)))));
  if (sueltos.length === 1 && libres.length === 1) sueltos[0].slug = libres[0].slug;
  return r;
}
