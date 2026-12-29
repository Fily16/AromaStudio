import { ImagenEditable } from '../../nucleo/modelos';

/**
 * Fotos editoriales (personas ficticias). Son ambiente: nunca se presentan como clientas, equipo ni fundadores.
 * Cualquier página puede reemplazar la suya desde tienda.json → sección → imagenes.
 */
const f = (id: string, ancho: number, alto: number, foco: string, alt: string): ImagenEditable => ({
  src: `contenido/img/editorial/${id}.webp`, srcMovil: `contenido/img/editorial/${id}-v.webp`, ancho, alto, foco, alt,
});

export const FOTOS = {
  serum: f('manos-serum-mejilla', 1600, 1200, '72% 50%', 'Mujer aplicando sérum transparente con un dedo en la mejilla'),
  cremaDorso: f('manos-crema-dorso', 1600, 1200, '45% 50%', 'Dos manos extendiendo crema blanca sobre el dorso'),
  protector: f('rutina-protector-pomulo', 1800, 1350, '62% 50%', 'Película fina de protector solar en barra sobre el pómulo'),
  solLima: f('rutina-sol-lima', 1800, 1350, '64% 45%', 'Mujer al sol de la tarde frente al mar en el malecón de Lima'),
  aceite: f('rutina-aceite-masaje', 1800, 1350, '48% 45%', 'Mujer de cabello canoso masajeándose las mejillas con aceite'),
  hombreCrema: f('rutina-hombre-crema', 1800, 1350, '30% 50%', 'Hombre poniéndose crema en el pómulo sobre fondo oliva oscuro'),
  tresPersonas: f('portada-tres-personas', 2000, 1125, '50% 50%', 'Tres personas adultas de distintas edades y tonos de piel mirando a la cámara'),
  mascarilla: f('portada-mascarilla', 1800, 1350, '45% 50%', 'Mujer con mascarilla de arcilla rosada en nariz y mejillas'),
  agua: f('portada-agua-manos', 2000, 1125, '58% 50%', 'Agua cayendo sobre dos manos en cuenco'),
  mesaCajas: f('nosotros-mesa-cajas', 2000, 1125, '50% 50%', 'Manos plegando cajas de cartón color oliva sobre una mesa de madera'),
  lavado: f('rutina-lavado', 1800, 1350, '55% 50%', 'Hombre lavándose la cara con espuma blanca'),
  mostrador: f('negocio-mostrador', 1800, 1350, '50% 50%', 'Mujer revisando un pedido en su celular junto a cajas color oliva'),
  entrega: f('negocio-entrega', 1800, 1350, '50% 50%', 'Mujer saliendo de una tienda con dos cajas color oliva'),
  celular: f('ayuda-celular', 2000, 1125, '78% 50%', 'Hombre con lentes escribiendo en su celular junto a la ventana'),
} as const;
