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
  /**
   * Anchos que existen de esta foto, en WebP y AVIF. `src` es la más grande y termina en su ancho: con
   * 'x-1000.webp' y [360, 640, 1000] también están 'x-360.webp', 'x-360.avif'… Lo usa `n-imagen` para elegir.
   */
  anchos?: number[];
  /** Lo mismo para `srcMovil`. */
  anchosMovil?: number[];
  /** Valor CSS de object-position. */
  foco?: string;
}

export interface ProductoBelleza {
  slug: string;
  codigoBarras: string | null;
  marca: string;
  nombre: string;
  nombreCorto: string;
  /** Qué es, en español: «Protector solar en barra». Solo lo que dice la ficha. */
  tipoProducto: string;
  /** Para qué sirve, en una línea y solo si la ficha lo dice; '' = no se pinta. */
  paraQue: string;
  /** Lo mismo en 2 a 5 palabras, para la tarjeta; '' = no se pinta. */
  paraQueCorto: string;
  /** Lo que lo separa de los demás de su categoría, para «¿Cuál elegir?». Solo con palabras de su ficha; '' si no hace falta. */
  distinto: string;
  /** Lo que la marca pide con piel sensible, literal de `datos`. Con él no va en regalos y, para piel sensible, va al final y lo dice. */
  avisoSensible: string;
  /** '' cuando el tamaño no está confirmado: en ese caso no se muestra nada. */
  tamano: string;
  /** «SPF50+ PA++++»; '' si no es protector solar. */
  proteccion: string;
  /** Slug de una categoría editable: 'proteccion-solar', 'serums', 'cremas', 'limpieza'… */
  categoria: string;
  paso: PasoRutina;
  /** Slug de escena/textura: 'barra' | 'crema' | 'gota' | 'espuma' | 'aceite' | 'leche' | 'arcilla' | 'capsulas'… */
  textura: string;
  /** Color vivo tomado del envase, para el fondo de su escena. */
  tono: string;
  /** Envase real sin fondo. */
  recorte: ImagenEditable;
  /** Foto principal para tarjetas (4:5, fondo neutro igual en todas). Sin ella la tarjeta usa el recorte. */
  foto?: ImagenEditable;
  /** Fotos oficiales. */
  galeria: ImagenEditable[];
  /** Solo de la ficha. */
  datos: string[];
  /** 'grasa', 'mixta', 'normal', 'seca', 'sensible' o 'todo tipo'. [] = la marca no lo declara: no se muestra nada. */
  piel: string[];
  /** Solo de la ficha, con el porcentaje cuando la ficha lo trae («Niacinamida 10 %»). */
  ingredientes: string[];
  /** Slugs de la biblioteca de ingredientes (tienda.json → ingredientes) que lleva este producto. */
  ingredientesSlugs: string[];
  /** Lista completa de ingredientes tal como la publica la marca (nombres INCI). No traducir ni reordenar. '' = no se muestra. */
  ingredientesCompletos: string;
  /** Aclara una marca que trae la lista («* Alérgenos…»). '' casi siempre. */
  ingredientesNota: string;
  modoUso: string | null;
  /** Lo mismo que `modoUso` en una línea, para arriba en la ficha; '' = no se pinta. */
  usoCorto: string;
  /** Qué se siente al ponérselo (acabado, textura), solo si `datos` o `modoUso` lo dicen; '' = no se pinta. */
  seSiente: string;
  /** Cuánto dura después de abrirlo («12 meses»); '' = no se halló y no se muestra. */
  duracionAbierto: string;
  /**
   * 'directa' = se agrega a la bolsa · 'consultar' = su precio no está confirmado: no se agrega, se pregunta por WhatsApp.
   * Sin precio de 1 unidad, o con precios que no bajan (1 ≥ 6 ≥ 12), se lee siempre como 'consultar'.
   */
  venta: 'directa' | 'consultar';
  /** Precio POR UNIDAD según el total de unidades de belleza del pedido: 1 a 5, 6 a 11 y 12 o más. */
  precios: { unidad: number | null; caja6: number; caja12: number };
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
  /** Qué falta para poder mostrarla (solo secciones con visible:false). No se pinta en la tienda. */
  pendiente?: string;
}

export type PaginaId =
  | 'inicio' | 'catalogo' | 'categoria' | 'marca' | 'producto' | 'perfume' | 'promocion'
  | 'favoritos' | 'buscador' | 'bolsa'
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
}

export interface TexturaEditable {
  slug: string;
  nombre: string;
  texto: string;
  visible: boolean;
}

export interface IngredienteEditable {
  slug: string;
  nombre: string;
  /** Resumen redactado solo con lo que dicen las fichas; '' si no dicen nada más que «lleva». */
  texto: string;
  /** Palabras con las que aparece en las fichas (para citar la frase exacta). */
  terminos: string[];
  destacado: boolean;
  visible: boolean;
}

export type TemaPregunta = 'comprar' | 'precios' | 'envios' | 'encargo' | 'perfumes' | 'pedido';

export interface PreguntaFrecuente {
  id: string;
  tema: TemaPregunta;
  pregunta: string;
  respuesta: string;
  visible: boolean;
}

/** Opción del filtro «Tu piel». `slug` es el mismo de `ProductoBelleza.piel`. */
export interface PielEditable { slug: string; nombre: string; ayuda: string }

export interface RedSocial {
  id: string;
  nombre: string;
  usuario: string;
  url: string;
  visible: boolean;
}

/** Cambios que se prenden y apagan en tienda.json. Apagado, la tienda queda como antes de tenerlo. */
export type Palanca = 'provinciaAdelanto' | 'clientesReales' | 'regalo' | 'compararPrecio' | 'ayudaElegir' | 'sinSalir' | 'fechaLlegada' | 'vuelta3' | 'destinoSimple';

export interface ContenidoTienda {
  palancas: Record<Palanca, boolean>;
  /** Lo que cambia de texto cuando esa palanca está prendida: `textos`, por clave; `frases`, ese trozo por el otro en toda la tienda. */
  siPalanca: Partial<Record<Palanca, { textos: Record<string, string>; frases: Record<string, string>; /** Solo en Ayuda y sus preguntas. */ ayuda: Record<string, string> }>>;
  /** Soles del empaque de regalo con tarjeta. Aquí y en ningún otro lado. */
  empaqueRegalo: number;
  marca: { nombre: string; lema: string; descripcion: string };
  contacto: { ciudad: string; mensajeWhatsApp: string };
  redes: RedSocial[];
  /** Categorías, a la vista. */
  menu: Enlace[];
  /** Lo que va aparte: para negocios, ayuda, mi pedido, nosotros. */
  menuAparte: Enlace[];
  pie: { titulo: string; enlaces: Enlace[] }[];
  /** Frases comunes a toda la tienda (botones, avisos). Ver `ContenidoService.t()`. */
  textos: Record<string, string>;
  paginas: Record<PaginaId, PaginaEditable>;
  categorias: CategoriaEditable[];
  marcas: MarcaEditable[];
  pasos: PasoEditable[];
  texturas: TexturaEditable[];
  ingredientes: IngredienteEditable[];
  pieles: PielEditable[];
  preguntasFrecuentes: PreguntaFrecuente[];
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

/** Desde cuántas unidades rige un precio de belleza. */
export type Tramo = 1 | 6 | 12;

/**
 * - 'disponible': belleza; se agrega desde 1 unidad y se pide por WhatsApp.
 * - 'consultar': belleza sin precio confirmado; no se agrega, se pregunta por WhatsApp.
 * - 'inmediata': hay stock en tienda; va al carrito.
 * - 'encargo': consolidado abierto; va al carrito (mínimo 3).
 * - 'encargo-cerrado': hoy no se puede comprar.
 */
export type EstadoCompra = 'disponible' | 'consultar' | 'inmediata' | 'encargo' | 'encargo-cerrado';

export interface PrecioVista {
  /** Precio protagonista en soles; null = se consulta. */
  valor: number | null;
  /** Listo para pintar: 'S/ 64' o 'Consultar precio'. */
  texto: string;
  /** Qué significa ese precio: 'por unidad', 'con entrega inmediata'… */
  explicacion: string;
  /** Segundo precio, chico: 'S/ 59 c/u desde 6'. '' = no se pinta. */
  nota: string;
  /** Todos los precios con su etiqueta. Belleza: [1 a 5, desde 6, desde 12]. Perfumes: inmediata y encargo. */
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
  tipo: 'agregar' | 'consultar' | 'agregar-stock' | 'agregar-encargo' | 'esperar';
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
  /** Qué es, en español: 'Protector solar en barra', 'Perfume'. */
  tipoProducto: string;
  /** Para qué sirve en una línea; '' = no se pinta. */
  paraQue: string;
  /** Lo mismo en 2 a 5 palabras, para la tarjeta; '' = no se pinta. */
  paraQueCorto: string;
  /** '50 ml', '18 g' o '' si no se sabe. */
  tamano: string;
  /** Recorte sin fondo (belleza y algunos perfumes) o la foto del panel. Para miniaturas y la ficha. */
  imagen: ImagenEditable;
  /** Foto principal de la tarjeta (4:5, con su fondo). null = pintar `imagen` sobre el mismo fondo neutro. */
  foto: ImagenEditable | null;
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

/* ───────────── Bolsa de belleza ───────────── */

export interface RenglonBolsa {
  producto: ProductoBelleza;
  cantidad: number;
  /** Con el precio que rige hoy para todo el pedido. */
  precioUnidad: number;
  subtotal: number;
}
export interface Avance {
  /** Unidades que faltan para el siguiente precio. */
  faltan: number;
  meta: 6 | 12;
  /** Lo que se paga ahora. */
  hoy: { unidades: number; total: number };
  /** Lo que se pagaría sumando `faltan` unidades de `referencia`, ya con el precio de `meta`. */
  con: { unidades: number; total: number };
  /** El de menor precio de los que ya lleva: con ese se calcula `con`. */
  referencia: ProductoBelleza;
}
/** Cálculo completo de una bolsa. Ver `calcularBolsa()`. */
export interface CuentaBolsa {
  renglones: RenglonBolsa[];
  unidades: number;
  tramo: Tramo;
  total: number;
  /** Lo que costaría lo mismo al precio de 1 unidad. */
  sinRebaja: number;
  ahorro: number;
  avance: Avance | null;
}
/** Fila de la escala de precios de la ficha. */
export interface FilaEscala {
  desde: Tramo;
  etiqueta: string;
  precio: number;
  texto: string;
  /** «Tu precio ahora». */
  vigente: boolean;
}
export interface UltimoPedido {
  fecha: Date;
  /** false = se abrió WhatsApp con este pedido, pero la persona no ha dicho si lo envió. */
  confirmado: boolean;
  /** Código con el que quedó registrado; '' si salió solo por WhatsApp. */
  codigo: string;
  /** Con los precios de hoy. */
  renglones: RenglonBolsa[];
  unidades: number;
  total: number;
  /** Productos distintos de ese pedido que hoy ya no se venden. */
  faltan: number;
}

/* ───────────── Resultados ───────────── */

export type MotivoRechazo =
  | 'no-cabe' | 'no-disponible' | 'consultar' | 'vacia' | 'encargo-cerrado' | 'otro-canal' | 'sin-stock' | 'tope';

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
