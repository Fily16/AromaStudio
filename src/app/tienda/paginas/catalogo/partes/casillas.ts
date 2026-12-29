/** Qué imágenes grandes van entre los productos. Sin Angular: fácil de probar. */
export interface Eleccion { tipo: 'categoria' | 'textura'; slug: string; vecino: number }
interface Vecino { categoria: string; belleza: { textura: string } | null }

/**
 * Para cada lugar del estante elige la portada de categoría o el macro de textura del producto más cercano, alternando
 * y sin repetir. Si no hay de un tipo usa el otro; si no queda ninguno, ese lugar no lleva imagen.
 */
export function elegirCasillas(ps: Vecino[], lugares: number[], conPortada: ReadonlySet<string>, conRender: ReadonlySet<string>): Eleccion[] {
  const usados = new Set<string>();
  const buscar = (tipo: Eleccion['tipo'], lugar: number): Eleccion | null => {
    const orden = ps.map((_, i) => i).sort((a, b) => Math.abs(a - lugar) - Math.abs(b - lugar) || b - a);
    for (const i of orden) {
      const slug = tipo === 'categoria' ? ps[i].categoria : ps[i].belleza?.textura ?? '';
      if (!(tipo === 'categoria' ? conPortada : conRender).has(slug) || usados.has(`${tipo}:${slug}`)) continue;
      usados.add(`${tipo}:${slug}`);
      return { tipo, slug, vecino: i };
    }
    return null;
  };
  return lugares.map((l, n) => {
    const primero = n % 2 ? 'textura' : 'categoria';
    return buscar(primero, l) ?? buscar(primero === 'textura' ? 'categoria' : 'textura', l);
  }).filter((x): x is Eleccion => !!x);
}
