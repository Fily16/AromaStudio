import { Seccion } from '../../nucleo/modelos';
import { VistaProducto } from '../../nucleo/modelos';

/** Frase editable de la sección (`textos` en tienda.json) con la redacción de diseño como respaldo. */
export const frase = (s: Seccion, clave: string, respaldo: string): string =>
  s.textos[clave] || respaldo;

/** Los productos pedidos por slug, en ese orden; los que falten se completan con el resto del catálogo. */
export function elegir(lista: VistaProducto[], slugs: string[], cuantos: number): VistaProducto[] {
  const por = new Map(lista.map((v) => [v.belleza!.slug, v]));
  const elegidos = slugs.map((s) => por.get(s)).filter((v): v is VistaProducto => !!v);
  return [...elegidos, ...lista.filter((v) => !elegidos.includes(v))].slice(0, cuantos);
}

/** Foto editorial de personas (public/contenido/img/editorial), versión vertical de 900×1200. */
export const editorial = (nombre: string, alt: string, foco = '50% 50%') => ({
  src: `contenido/img/editorial/${nombre}-v.webp`,
  alt,
  ancho: 900,
  alto: 1200,
  foco,
});
