/** «S/ 14.80 por 10 ml» o «S/ 35.56 por 10 g», para comparar envases distintos; '' si el tamaño no se entiende. Por 10 y no por 100: así nunca sale un monto mayor que el precio. */
export function porMedida(precio: number | null, tamano: string): string {
  const m = /^(\d+(?:[.,]\d+)?)\s*(ml|g)$/i.exec(tamano.trim()), n = m ? parseFloat(m[1].replace(',', '.')) : 0;
  return n && precio ? `S/\u00a0${((precio / n) * 10).toFixed(2)} por 10\u00a0${m![2].toLowerCase()}` : '';
}
