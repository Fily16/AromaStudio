/** La textura de al lado; al llegar al final vuelve a empezar. */
export function siguienteTextura(slugs: string[], actual: string, paso: number): string | null {
  if (!slugs.length) return null;
  const i = Math.max(0, slugs.indexOf(actual));
  return slugs[(i + paso + slugs.length) % slugs.length];
}

