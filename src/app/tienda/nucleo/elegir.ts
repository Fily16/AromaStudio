import { VistaProducto } from './modelos';
import { NO_SE, rangoPiel } from './piel.service';
import { conRetinoide } from './rutinas';
import { normalizar } from './texto';

/** Qué palabra de la ficha pesa a favor de cada piel, y cuál en contra. Normal y «No lo sé» no tienen: gana el de menor precio. */
const A_FAVOR: Record<string, RegExp> = { grasa: /sebo/, mixta: /sebo/, seca: /hidrat/, sensible: /calma/ };
const EN_CONTRA: Record<string, RegExp> = { seca: /sebo|mate\b/ };
const frases = (t: string) => t.split(/(?<=\.)\s+/).filter(Boolean);

export interface Eleccion {
  v: VistaProducto;
  /** La frase de su ficha que habla de lo que le pasa a esa piel; '' si ninguna. */
  porque: string;
  /** Es el de menor precio de toda la belleza. */
  menor: boolean;
  /** Uno más barato que también le sirve; si no hay, otro del mismo tipo con distinta textura. null = no hay otro. */
  otro: { v: VistaProducto; barato: boolean } | null;
}

/**
 * UN producto para quien no sabe cuál llevar, sacado solo de las fichas: que sirva a su piel (sin saberla, a todas) y que no
 * lleve retinol, retinal ni un aviso de la marca. Entre esos, el que su ficha describe para esa piel y, si empatan, el de
 * menor precio. `categoria`: de cuál. `soloAhi`: la persona ya está en esa categoría, no se le ofrece nada de otra.
 */
export function elegir(belleza: VistaProducto[], piel: string | null, categoria: string, soloAhi = false): Eleccion | null {
  const suya = piel || NO_SE, precio = (v: VistaProducto) => v.precio.valor ?? Infinity;
  const venta = belleza.filter((v) => v.belleza && v.accion.tipo === 'agregar' && v.accion.habilitada && v.precio.valor !== null);
  const sirven = venta.filter((v) => { const b = v.belleza!; return rangoPiel(b, suya) < 2 && !b.avisoSensible && !conRetinoide(b); }).sort((a, b) => precio(a) - precio(b));
  const frase = (v: VistaProducto) => { const b = v.belleza!, si = A_FAVOR[suya]; return si ? [frases(b.paraQue), b.datos].map((l) => l.find((x) => si.test(normalizar(x))) ?? '') : ['', '']; };
  const puntos = (v: VistaProducto) => {
    const b = v.belleza!, [clara, dato] = frase(v), n = clara ? 2 : dato ? 1 : 0;
    return (n && n + +(rangoPiel(b, suya) === 0)) - +(EN_CONTRA[suya]?.test(normalizar(`${b.paraQueCorto} ${b.datos.join(' ')}`)) ?? false);
  };
  const ahi = sirven.filter((v) => v.categoria === categoria), v = [...ahi].sort((a, b) => puntos(b) - puntos(a) || precio(a) - precio(b))[0];
  if (!v) return null;
  const barato = [...ahi, ...(soloAhi ? [] : sirven)].find((x) => precio(x) < precio(v));
  const distinto = barato ? null : ahi.find((x) => x !== v && x.belleza!.textura !== v.belleza!.textura);
  return {
    v, porque: frase(v).find(Boolean) ?? '', menor: precio(v) === Math.min(...venta.map(precio)),
    otro: barato ? { v: barato, barato: true } : distinto ? { v: distinto, barato: false } : null,
  };
}
