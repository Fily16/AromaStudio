/** Una lista dicha como se habla: «jengibre, limón y menta». */
export function enFrase(lista: string[]): string {
  return lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(lista.at(-1)!) ? 'e' : 'y'} ${lista.at(-1)}`;
}
/**
 * ['todo tipo'] → «Para todo tipo de piel» · ['grasa', 'mixta'] → «Para piel grasa y mixta» · [] → ''.
 * Con la piel que eligió la persona («Piel seca»), un producto de todo tipo lo dice: «Para todo tipo de piel, también piel seca».
 */
export function paraPiel(piel: string[], elegida = ''): string {
  return piel.includes('todo tipo') ? `Para todo tipo de piel${/^piel/i.test(elegida) ? `, también ${elegida.toLowerCase()}` : ''}` : piel.length ? `Para piel ${enFrase(piel)}` : '';
}

/** Lo mismo en un renglón que ya dice «Piel»: «Todo tipo, también seca» · «Grasa, normal y mixta» · ''. */
export function pielCorta(piel: string[], elegida = ''): string {
  const t = piel.includes('todo tipo') ? `Todo tipo${/^piel/i.test(elegida) ? `, también ${elegida.toLowerCase().replace(/^piel /, '')}` : ''}` : enFrase(piel);
  return t && t[0].toUpperCase() + t.slice(1);
}

type Notas = { nombre: string }[];
/** A qué huele un perfume, solo con las notas de su ficha: las primeras de salida y las de fondo. '' si no trae ninguna. */
export function olor(salida: Notas, corazon: Notas, fondo: Notas): string {
  const dicho = (l: Notas) => enFrase(l.slice(0, 3).map((n) => n.nombre.toLowerCase()));
  const inicio = dicho(salida), queda = dicho(fondo.length ? fondo : corazon);
  return inicio && queda ? `Huele a ${inicio} al inicio; después, a ${queda}.` : inicio || queda ? `Huele a ${inicio || queda}.` : '';
}
