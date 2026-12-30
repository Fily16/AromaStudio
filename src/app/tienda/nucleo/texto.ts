/** Utilidades puras de texto y números para toda la tienda. */

/** Minúsculas, sin tildes ni signos raros: para buscar y comparar. */
export function normalizar(texto: string | null | undefined): string {
  return (texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9%+.]+/g, ' ')
    .trim();
}

/** 'Dr.Althea' → 'dr-althea'. */
export function aSlug(texto: string | null | undefined): string {
  return normalizar(texto)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** 1218 → 'S/ 1,218' · 59.9 → 'S/ 59.90' · -5 → '-S/ 5'. */
/** «S/ 20» no se parte al final de la línea, tampoco dentro de un texto editable. */
/** Tope de la tarjeta de regalo: lo que entra escrito a mano. */
export const LARGO_TARJETA = 160;

export const montosEnteros = (t: string): string => t.replace(/S\/ (?=\d)/g, 'S/\u00a0');

export function soles(valor: number): string {
  const v = Math.round((valor + Number.EPSILON) * 100) / 100;
  const abs = Math.abs(v);
  const [entero, decimal] = abs.toFixed(Number.isInteger(abs) ? 0 : 2).split('.');
  const miles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${v < 0 ? '-' : ''}S/ ${miles}${decimal ? '.' + decimal : ''}`;
}

/** Lee lo que la persona escribe como precio ('59,90', 'S/ 1,200'). null si no es un número positivo. */
export function leerPrecio(texto: string | number | null | undefined): number | null {
  if (typeof texto === 'number') return Number.isFinite(texto) && texto > 0 ? texto : null;
  let t = (texto ?? '').replace(/s\/\.?/i, '').replace(/\s/g, '');
  // Coma de miles ('1,200') o coma decimal ('59,90').
  t = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? Math.round(n * 100) / 100 : null;
}

export function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

/** Reemplaza {clave} por su valor ('{nombre} | Nurevia'). */
export function rellenar(plantilla: string, valores: Record<string, string | number>): string {
  return plantilla.replace(/\{(\w+)\}/g, (m, k: string) => (k in valores ? String(valores[k]) : m));
}

/** Reparte por turnos: el primero de cada grupo, luego el segundo de cada uno… Dentro del grupo respeta el orden. */
export function alternar<T>(lista: readonly T[], grupo: (x: T) => unknown): T[] {
  const grupos = new Map<unknown, T[]>();
  for (const x of lista) { const g = grupo(x); grupos.set(g, [...(grupos.get(g) ?? []), x]); }
  const out: T[] = [];
  for (let i = 0; out.length < lista.length; i++) for (const g of grupos.values()) if (i < g.length) out.push(g[i]);
  return out;
}

/** Días completos desde una fecha 'AAAA-MM-DD' (hora de Lima). */
export const diasEntre = (fecha: string, hoy: Date): number => Math.floor((hoy.getTime() - Date.parse(`${fecha}T00:00:00-05:00`)) / 86_400_000);
