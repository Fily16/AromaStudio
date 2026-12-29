import { ImagenEditable } from '../../nucleo/modelos';

/**
 * Fotos editoriales (personas ficticias). Son ambiente: nunca se presentan como clientas, equipo ni fundadores.
 * Cualquier página puede reemplazar la suya desde tienda.json → sección → imagenes.
 */
const f = (id: string, ancho: number, alto: number, foco: string, alt: string): ImagenEditable => ({
  src: `contenido/img/editorial/${id}.webp`, srcMovil: `contenido/img/editorial/${id}-v.webp`, ancho, alto, foco, alt,
});

export const FOTOS = {
  solLima: f('rutina-sol-lima', 1800, 1350, '64% 45%', 'Mujer al sol de la tarde frente al mar en el malecón de Lima'),
  celular: f('ayuda-celular', 2000, 1125, '78% 50%', 'Hombre con lentes escribiendo en su celular junto a la ventana'),
} as const;
