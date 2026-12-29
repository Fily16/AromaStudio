import { normalizar } from '../../nucleo/texto';

/** «50 ml» → { n: 50, unidad: 'ml' }. null si el tamaño no trae una medida clara (packs, «2 x 20 ml», vacío). */
export function medida(tamano: string): { n: number; unidad: string } | null {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(ml|g)\s*$/i.exec(tamano);
  const n = m ? Number(m[1].replace(',', '.')) : 0;
  return n > 0 ? { n, unidad: m![2].toLowerCase() } : null;
}

/** Precio por ml o por g de cada uno. null si no se pueden comparar de forma justa (falta un dato o son unidades distintas). */
export function porMedida(ps: { tamano: string; precio: number }[]): { unidad: string; valores: number[] } | null {
  const ms = ps.map((p) => medida(p.tamano));
  if (ps.length < 2 || ps.some((p, i) => !ms[i] || !(p.precio > 0) || ms[i]!.unidad !== ms[0]!.unidad)) return null;
  return { unidad: ms[0]!.unidad, valores: ps.map((p, i) => Math.round((p.precio / ms[i]!.n) * 100) / 100) };
}

/** Lo que está en todas las listas, sin importar porcentajes, paréntesis, tildes ni mayúsculas. Con las palabras de la primera. */
export function enComun(listas: string[][]): string[] {
  if (listas.length < 2) return [];
  const base = (t: string) => normalizar(t.replace(/\([^)]*\)/g, '').replace(/\d+(?:[.,]\d+)?\s*%/g, '')).trim();
  const otras = listas.slice(1).map((l) => new Set(l.map(base)));
  const vistos = new Set<string>();
  return listas[0].filter((t) => {
    const b = base(t);
    if (!b || vistos.has(b) || !otras.every((o) => o.has(b))) return false;
    vistos.add(b);
    return true;
  }).map((t) => t.replace(/\s*\([^)]*\)/g, '').replace(/\s*\d+(?:[.,]\d+)?\s*%/g, '').trim());
}
