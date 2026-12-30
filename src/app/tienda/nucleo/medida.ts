/** «S/ 148.00 por 100 ml» o «S/ 35.56 por 10 g», para comparar envases distintos; '' si el tamaño no se entiende. */
export function porMedida(precio: number | null, tamano: string): string {
  const m = /^(\d+(?:[.,]\d+)?)\s*(ml|g)$/i.exec(tamano.trim()), n = m ? parseFloat(m[1].replace(',', '.')) : 0;
  const de = m?.[2].toLowerCase() === 'g' ? 10 : 100;
  return n && precio ? `S/\u00a0${((precio / n) * de).toFixed(2)} por ${de}\u00a0${m![2].toLowerCase()}` : '';
}
