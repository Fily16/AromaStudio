/**
 * Contrato de datos de la tienda Nurevia.
 * Todo lo que se muestra sale de `public/contenido/*.json` (belleza y textos) o del backend (perfumes).
 */

import type { Product, Promotion } from '../../models/api.models';

/* ───────────── Belleza (public/contenido/belleza.json) ───────────── */

export type PasoRutina = 'limpiar' | 'tratar' | 'hidratar' | 'proteger';

export interface ImagenEditable {
  src: string;
  alt: string;
  ancho: number;
  alto: number;
  srcMovil?: string;
  /** Valor CSS de object-position. */
  foco?: string;
}

export interface ProductoBelleza {
  slug: string;
  codigoBarras: string | null;
  marca: string;
  nombre: string;
  nombreCorto: string;
  /** '' cuando el tamaño no está confirmado: en ese caso no se muestra nada. */
  tamano: string;
  /** Slug de una categoría editable: 'proteccion-solar', 'serums', 'cremas', 'limpieza'… */
  categoria: string;
  paso: PasoRutina;
  /** Slug de escena/textura: 'barra' | 'crema' | 'gota' | 'espuma' | 'aceite' | 'leche' | 'arcilla' | 'capsulas'… */
  textura: string;
  /** Color vivo tomado del envase, para el fondo de su escena. */
  tono: string;
  /** Envase real sin fondo. */
  recorte: ImagenEditable;
  /** Fotos oficiales. */
  galeria: ImagenEditable[];
  /** Solo de la ficha. */
  datos: string[];
  /** Solo si la ficha lo dice; si no, []. */
  piel: string[];
  /** Solo de la ficha, con el porcentaje cuando la ficha lo trae («Niacinamida 10 %»). */
  ingredientes: string[];
  /** Slugs de la biblioteca de ingredientes (tienda.json → ingredientes) que lleva este producto. */
  ingredientesSlugs: string[];
  modoUso: string | null;
  /** Precios por unidad. `unidad: null` = no hay precio suelto; se consulta por WhatsApp. */
  precios: { caja6: number; caja12: number; unidad: number | null };
  visible: boolean;
  orden: number;
}

/* ───────────── Contenido editable (public/contenido/tienda.json) ───────────── */

export interface Enlace {
  texto: string;
  /** Ruta interna ('/catalogo?paso=limpiar'), 'https://…' o 'whatsapp'. */
  destino: string;
  /** Solo para destino 'whatsapp': mensaje precargado. */
  mensaje?: string;
}

/** Pieza repetible dentro de una sección (paso, tarjeta, dato…). */
export interface ItemSeccion {
  id: string;
  titulo: string;
  texto: string;
  imagen?: ImagenEditable;
  enlace?: Enlace;
}

export interface Seccion {
  /** Identifica qué pieza la dibuja. El ORDEN es el del arreglo. */
  id: string;
  visible: boolean;
  titulo: string;
  texto: string;
  /** Frases sueltas de la sección (botones, notas, estados). */
  textos: Record<string, string>;
  imagenes: Record<string, ImagenEditable>;
  acciones: Enlace[];
  items: ItemSeccion[];
  /** Slugs de belleza elegidos a mano; [] = lo decide el catálogo. */
  productos: string[];
  /** Carpeta de `public/escenas/` o '' si no usa. */
  escena: string;
  /** Qué falta para poder mostrarla (solo secciones con visible:false). No se pinta en la tienda. */
  pendiente?: string;
}

export type PaginaId =
  | 'inicio' | 'catalogo' | 'categoria' | 'marcas' | 'marca' | 'producto' | 'perfume' | 'promocion'
  | 'caja' | 'favoritos' | 'comparador' | 'buscador' | 'bolsa'
  | 'rutina' | 'ingredientes' | 'ingrediente' | 'texturas'
  | 'mayorista' | 'nosotros' | 'ayuda' | 'mi-pedido' | 'contacto' | 'no-encontrada' | 'legales';

export interface PaginaEditable {
  /** Título y descripción para el navegador y buscadores. '{nombre}' se reemplaza en páginas con slug. */
  seo: { titulo: string; descripcion: string };
  secciones: Seccion[];
}

export interface CategoriaEditable {
  slug: string;
  nombre: string;
  texto: string;
  /** Para armar frases: «un protector», «una crema». */
  singular: string;
  imagen?: ImagenEditable;
  visible: boolean;
}

export interface MarcaEditable {
  slug: string;
  nombre: string;
  texto: string;
  imagen?: ImagenEditable;
  visible: boolean;
}

export interface PasoEditable {
  slug: PasoRutina;
  nombre: string;
  texto: string;
  imagen?: ImagenEditable;
}

export interface TexturaEditable {
  slug: string;
  nombre: string;
  texto: string;
  /** Carpeta de `public/escenas/` o ''. */
  escena: string;
  visible: boolean;
}

export interface IngredienteEditable {
  slug: string;
  nombre: string;
  /** Resumen redactado solo con lo que dicen las fichas; '' si no dicen nada más que «lleva». */
  texto: string;
  /** Palabras con las que aparece en las fichas (para citar la frase exacta). */
  terminos: string[];
  imagen?: ImagenEditable;
  /** Textura/escena que lo acompaña, o ''. */
  escena: string;
  destacado: boolean;
  visible: boolean;
}

export interface OpcionPregunta {
  id: string;
  texto: string;
  ayuda?: string;
  /** Tipo de piel buscado en `ProductoBelleza.piel`. */
  piel?: string;
  /** Palabras buscadas en las frases de la ficha; la frase encontrada es la explicación. */
  palabras?: string[];
  /** Restringe `palabras` a un paso (ej. acabado del protector). */
  paso?: PasoRutina;
}

export interface PreguntaRutina {
  id: string;
  texto: string;
  ayuda: string;
  opciones: OpcionPregunta[];
}

export type TemaPregunta = 'comprar' | 'cajas' | 'envios' | 'encargo' | 'perfumes' | 'pedido';

export interface PreguntaFrecuente {
  id: string;
  tema: TemaPregunta;
  pregunta: string;
  respuesta: string;
  visible: boolean;
}

export interface RedSocial {
  id: string;
  nombre: string;
  usuario: string;
  url: string;
  visible: boolean;
}

/**
 * Mezcla de 6 ya elegida. El criterio se comprueba con las fichas:
 * - 'pasos': los cuatro pasos de la rutina · 'marcas-distintas': ninguna marca se repite
 * - 'menor-precio': los de menor precio · 'catalogo': los primeros del catálogo (con el filtro que se ponga)
 */
export type ReglaMezcla = 'pasos' | 'marcas-distintas' | 'menor-precio' | 'catalogo';
export interface CajaArmadaEditable {
  slug: string;
  nombre: string;
  texto: string;
  regla: ReglaMezcla;
  /** Filtros opcionales: solo esa categoría o solo los que llevan ese ingrediente ('' = todos). */
  categoria: string;
  ingrediente: string;
  /** 6 slugs elegidos a mano; [] = los elige la regla. */
  productos: string[];
  visible: boolean;
}

export interface ContenidoTienda {
  marca: { nombre: string; lema: string; descripcion: string };
  contacto: { ciudad: string; mensajeWhatsApp: string };
  redes: RedSocial[];
  menu: Enlace[];
  pie: { titulo: string; enlaces: Enlace[] }[];
  /** Frases comunes a toda la tienda (botones, avisos). Ver `ContenidoService.t()`. */
  textos: Record<string, string>;
  paginas: Record<PaginaId, PaginaEditable>;
  categorias: CategoriaEditable[];
  marcas: MarcaEditable[];
  pasos: PasoEditable[];
  texturas: TexturaEditable[];
  ingredientes: IngredienteEditable[];
  preguntasRutina: PreguntaRutina[];
  preguntasFrecuentes: PreguntaFrecuente[];
  cajasArmadas: CajaArmadaEditable[];
  perfumes: {
    /** Ids que nunca van en piezas destacadas (sí aparecen en el catálogo). */
    noDestacar: number[];
    /** Palabras del nombre que suben en la selección destacada. */
    prioridad: string[];
    /**
     * Perfumes con recorte propio en `contenido/img/perfumes/<id>.webp` (y `<id>-m.webp`).
     * Se usa solo mientras la foto del panel siga siendo `fotoPanel`: si allí la cambian, manda la nueva.
     */
    recortes: Record<string, { fotoPanel: string; ancho: number; alto: number }>;
  };
}

/* ───────────── Vista común de producto (belleza + perfumes) ───────────── */

export type TipoProducto = 'belleza' | 'perfume';
export type CanalPerfume = 'STOCK' | 'CONSOLIDADO';

/**
 * - 'caja': belleza; se compra dentro de una caja de 6 o 12 (WhatsApp).
 * - 'inmediata': hay stock en tienda; va al carrito.
 * - 'encargo': consolidado abierto; va al carrito (mínimo 3).
 * - 'encargo-cerrado': hoy no se puede comprar.
 */
export type EstadoCompra = 'caja' | 'inmediata' | 'encargo' | 'encargo-cerrado';

export interface PrecioVista {
  /** Precio protagonista en soles; null = se consulta. */
  valor: number | null;
  /** Listo para pintar: 'S/ 54' o 'Consultar'. */
  texto: string;
  /** Qué significa ese precio: 'por unidad en caja de 12'. Mostrarla SIEMPRE junto al precio. */
  explicacion: string;
  /** Todos los precios con su etiqueta (caja de 6, caja de 12, inmediata, encargo). */
  lineas: { etiqueta: string; valor: number; texto: string }[];
  /** Precio de referencia tachado (solo perfumes que lo traen) o null. */
  antes: number | null;
  ahorroPct: number | null;
}

export interface OpcionCanal {
  canal: CanalPerfume;
  etiqueta: string;
  precio: number;
  disponible: boolean;
  /** Tope de unidades (STOCK) o null si no hay. */
  tope: number | null;
  /** Unidades mínimas del pedido completo. */
  minimo: number;
}

export interface AccionProducto {
  tipo: 'agregar-caja' | 'agregar-stock' | 'agregar-encargo' | 'esperar';
  texto: string;
  habilitada: boolean;
}

export interface VistaProducto {
  /** Id único en toda la tienda: 'belleza:<slug>' o 'perfume:<id>'. Usar como `track`. */
  clave: string;
  tipo: TipoProducto;
  /** Para [routerLink]: ['/belleza', slug] o ['/producto', id]. */
  ruta: (string | number)[];
  marca: string;
  marcaSlug: string;
  nombre: string;
  nombreCorto: string;
  /** '50 ml', '18 g' o '' si no se sabe. */
  tamano: string;
  imagen: ImagenEditable;
  /** Slug de categoría; todos los perfumes van en 'perfumes'. */
  categoria: string;
  categoriaNombre: string;
  /** Color para su escena o fondo. */
  tono: string;
  precio: PrecioVista;
  estado: EstadoCompra;
  /** Etiqueta corta del estado: 'Entrega inmediata', 'Por encargo'… */
  estadoTexto: string;
  comprable: boolean;
  accion: AccionProducto;
  /** Solo si su precio y stock salen del backend. */
  canales: OpcionCanal[];
  /** Quedan 3 o menos en stock (se avisa sin decir el número). */
  pocasUnidades: boolean;
  esNuevo: boolean;
  /** Presente en belleza. */
  belleza: ProductoBelleza | null;
  /** Presente en perfumes y en belleza ya cargada en el backend. */
  perfume: Product | null;
}

export interface MarcaVista extends MarcaEditable {
  belleza: number;
  perfumes: number;
  total: number;
}
export interface CategoriaVista extends CategoriaEditable {
  total: number;
}
export interface TexturaVista extends TexturaEditable {
  total: number;
}
export interface IngredienteVista extends IngredienteEditable {
  total: number;
  /** La frase exacta de cada ficha donde aparece. */
  citas: { slug: string; producto: string; marca: string; frase: string }[];
}

/* ───────────── Caja, bolsa y resultados ───────────── */

export type TamanoCaja = 6 | 12;

/** Lo que se guarda en el navegador. */
export interface CajaGuardada {
  id: string;
  tamano: TamanoCaja;
  /** Un slug por espacio, null = vacío. Longitud = tamano. */
  espacios: (string | null)[];
}

export interface LineaCaja {
  producto: ProductoBelleza;
  cantidad: number;
  precioUnidad: number;
  subtotal: number;
}

export interface CajaVista {
  id: string;
  /** 'Caja 1', 'Caja 2'… */
  nombre: string;
  tamano: TamanoCaja;
  espacios: (ProductoBelleza | null)[];
  lineas: LineaCaja[];
  llenos: number;
  faltan: number;
  completa: boolean;
  vacia: boolean;
  /**
   * Precio que se paga HOY: el de caja de 12 solo con las 12 puestas; mientras falte algo, el de caja de 6.
   * `lineas`, `total` y `precioPromedio` ya vienen con esta tarifa: nunca se muestra menos de lo que se pagaría.
   */
  tarifa: TamanoCaja;
  /** Suma de lo que hay dentro, según `tarifa`. */
  total: number;
  /** total / llenos (los productos tienen precios distintos); null si está vacía. */
  precioPromedio: number | null;
  /** Lo que ya se ahorra frente al precio de la caja de 6 (0 mientras no haya una caja de 12 completa). */
  ahorro: number;
  /** Cuánto baja lo que ya está dentro al completar 12 (0 si ya se ganó). */
  ahorroPosible: number;
  /** Promedio por unidad de lo que hay dentro cuando se complete 12; null si ya se ganó, no baja o está vacía. */
  promedioCon12: number | null;
}

export type MotivoRechazo =
  | 'caja-llena' | 'no-cabe' | 'no-disponible' | 'encargo-cerrado' | 'otro-canal' | 'sin-stock'
  | 'tope' | 'otro-tipo' | 'repetido';

export interface Resultado {
  ok: boolean;
  motivo?: MotivoRechazo;
  /** Frase lista para mostrar al cliente. */
  mensaje: string;
}

export interface DatosCliente {
  nombre?: string;
  ciudad?: string;
}

/** Publicación del negocio: pack real del backend o banner configurado en el panel. */
export type Publicacion =
  | { tipo: 'promo'; promo: Promotion }
  | { tipo: 'banner'; banner: import('../../models/api.models').Banner };
