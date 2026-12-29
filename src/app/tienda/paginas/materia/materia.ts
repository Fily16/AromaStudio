import { ImagenEditable, IngredienteVista, ProductoBelleza, VistaProducto } from '../../nucleo/modelos';
import { normalizar } from '../../nucleo/texto';

/** Un ingrediente tal como lo escribe la ficha, con su página en la biblioteca si existe. */
export interface IngredienteDeFicha { texto: string; slug: string | null }

/** Une cada ingrediente de la ficha («Niacinamida 10 %») con la biblioteca. Nunca cambia el texto de la ficha. */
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

/** Foto oficial donde se ve la textura fuera del envase, si la marca la publicó. */
export function fotoTextura(p: Pick<ProductoBelleza, 'galeria'>): ImagenEditable | null {
  const con = p.galeria.filter((g) => /textura/i.test(g.alt));
  return con.at(-1) ?? null;
}

/**
 * Qué enseña la ficha en «por dentro»: la escena 3D solo si está hecha en el tono de este producto; si no, la foto oficial
 * de su textura; y sin ninguna de las dos, nada (no se muestra la textura de otro).
 */
export function porDentro(p: Pick<ProductoBelleza, 'tono' | 'galeria'>, fondoEscena: string | null | undefined): 'escena' | 'foto' | '' {
  if (fondoEscena && fondoEscena.toUpperCase() === p.tono.toUpperCase()) return 'escena';
  return fotoTextura(p) ? 'foto' : '';
}

/** Los nombres largos bajan un tamaño para que quepan en dos líneas. */
export function claseTitulo(nombre: string): string { return nombre.length > 23 ? 'n-t2' : 'n-t1'; }

/** Cómo se muestra una foto de textura: llena la pantalla o se posa entera sobre su propio fondo blanco. */
export interface FotoTextura { imagen: ImagenEditable; producto: VistaProducto; modo: 'llenar' | 'posar' | 'envase' }

/** La foto oficial donde mejor se ve cada textura (elegidas a ojo entre las galerías de las marcas). */
const PORTADAS: Record<string, { producto: string; foto: string; modo: 'llenar' | 'posar'; foco: string }> = {
  gota: { producto: 'medicube-pdrn-pink-peptide-serum', foto: 'galeria-3', modo: 'posar', foco: '50% 50%' },
  crema: { producto: 'beautyofjoseon-dynasty-cream', foto: 'galeria-3', modo: 'llenar', foco: '50% 40%' },
  barra: { producto: 'beautyofjoseon-matte-sun-stick', foto: 'galeria-3', modo: 'llenar', foco: '50% 40%' },
  espuma: { producto: 'skin1004-poremizing-deep-cleansing-foam', foto: 'galeria-2', modo: 'llenar', foco: '50% 8%' },
  leche: { producto: 'beautyofjoseon-rice-milk', foto: 'galeria-2', modo: 'llenar', foco: '50% 55%' },
  arcilla: { producto: 'skin1004-poremizing-clay-stick-mask', foto: 'galeria-2', modo: 'llenar', foco: '50% 88%' },
  capsulas: { producto: 'medicube-pdrn-collagen-capsule-cream', foto: 'galeria-3', modo: 'llenar', foco: '50% 45%' },
};
/** Si el producto o su foto ya no están, usa otra foto de textura; si no hay ninguna, el envase. */
export function portadaTextura(slug: string, productos: VistaProducto[]): FotoTextura | null {
  const lista = productos.filter((v) => v.belleza?.textura === slug), c = PORTADAS[slug];
  const p = c && lista.find((v) => v.belleza!.slug === c.producto), g = p?.belleza!.galeria.find((x) => x.src.includes(`/${c.foto}`));
  if (p && g) return { imagen: { ...g, foco: c.foco }, producto: p, modo: c.modo };
  for (const v of lista) { const f = fotoTextura(v.belleza!); if (f) return { imagen: f, producto: v, modo: 'llenar' }; }
  return lista[0] ? { imagen: lista[0].imagen, producto: lista[0], modo: 'envase' } : null;
}
