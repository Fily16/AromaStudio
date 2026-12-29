import { CajaVista, ProductoBelleza, TamanoCaja } from '../../nucleo/modelos';
import { contraste, TINTA, tonoLegible } from '../../ui/tono';

/** Promedio a precio de caja de 6, para tacharlo cuando ya se ganó el de 12. Todo lo demás sale de `CajaVista`. */
export function antesDe(c: Pick<CajaVista, 'ahorro' | 'total' | 'llenos'>): number | null {
  return c.ahorro > 0 ? Math.round(((c.total + c.ahorro) / c.llenos) * 100) / 100 : null;
}

/** Precio por unidad más bajo para «Desde…» con la caja vacía. */
export function desde(productos: ProductoBelleza[], t: TamanoCaja): number | null {
  const v = productos.map((p) => (t === 12 ? p.precios.caja12 : p.precios.caja6)).filter((n) => n > 0);
  return v.length ? Math.min(...v) : null;
}

/** Color de la mesa: el del último producto, salvo que sea casi igual a la caja y la borre. */
export function mesaDe(tono: string | undefined, papel: string): string {
  return tono && contraste(tono, TINTA) >= 1.55 ? tonoLegible(tono) : papel;
}
