/** Una lista dicha como se habla: «jengibre, limón y menta». */
export function enFrase(lista: string[]): string {
  return lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(lista.at(-1)!) ? 'e' : 'y'} ${lista.at(-1)}`;
}
/** ['todo tipo'] → «Para todo tipo de piel» · ['grasa', 'mixta'] → «Para piel grasa y mixta» · [] → ''. */
export function paraPiel(piel: string[]): string {
  return piel.includes('todo tipo') ? 'Para todo tipo de piel' : piel.length ? `Para piel ${enFrase(piel)}` : '';
}
