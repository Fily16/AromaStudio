import { ImagenEditable, Seccion } from '../../nucleo/modelos';

/** Texto editable de una sección (tienda.json → textos) con respaldo si todavía no está escrito ahí. */
export const txt = (s: Seccion, clave: string, respaldo: string): string => s.textos[clave]?.trim() || respaldo;

/** Foto editorial: manda la de tienda.json → imagenes; si no hay, la de `contenido/img/editorial/`. */
export const foto = (s: Seccion, clave: string, respaldo: ImagenEditable | null): ImagenEditable | null => s.imagenes[clave] ?? respaldo;
