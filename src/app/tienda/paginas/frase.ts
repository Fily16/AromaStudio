/** Una lista dicha como se habla: «jengibre, limón y menta». */
export function enFrase(lista: string[]): string {
  return lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(lista.at(-1)!) ? 'e' : 'y'} ${lista.at(-1)}`;
}
/**
 * ['todo tipo'] → «Para todo tipo de piel» · ['grasa', 'mixta'] → «Para piel grasa y mixta» · [] → ''.
 * Con la piel que eligió la persona («Piel seca»), un producto de todo tipo lo dice: «Para todo tipo de piel, también piel seca».
 */
export function paraPiel(piel: string[], elegida = ''): string {
  return piel.includes('todo tipo') ? `Para todo tipo de piel${elegida ? `, también ${elegida.toLowerCase()}` : ''}` : piel.length ? `Para piel ${enFrase(piel)}` : '';
}

type Notas = { nombre: string }[];
/** A qué huele un perfume, solo con las notas de su ficha: las primeras de salida y las de fondo. '' si no trae ninguna. */
export function olor(salida: Notas, corazon: Notas, fondo: Notas): string {
  const dicho = (l: Notas) => enFrase(l.slice(0, 3).map((n) => n.nombre.toLowerCase()));
  const inicio = dicho(salida), queda = dicho(fondo.length ? fondo : corazon);
  return inicio && queda ? `Huele a ${inicio} al inicio; después, a ${queda}.` : inicio || queda ? `Huele a ${inicio || queda}.` : '';
}
