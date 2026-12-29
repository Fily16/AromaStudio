import { ProductoBelleza, TamanoCaja } from '../../nucleo/modelos';

/** Un espacio de la caja, en % del cuadro que la contiene. */
export interface EspacioPlano { x: number; y: number; ancho: number; alto: number }

/** La caja vista desde arriba: medidas del cuadro, dónde está la caja dentro de él y sus espacios. */
export interface PlanoCaja {
  /** Ancho / alto de la caja sin el margen del cuadro. */
  proporcion: number;
  /** Rectángulo de la caja dentro de la imagen, en %. */
  caja: EspacioPlano;
  espacios: EspacioPlano[];
  abierta: string;
  cerrada: string;
  /** Dónde está el sello en la tapa del render, en % de la imagen. */
  sello?: EspacioPlano;
  /** Trozo de tapa sin la estrella, para taparla mientras cae el sello. */
  lisa?: string;
  /** La caja cerrada en tres cuartos: la toma final. */
  entera?: string;
}

/* Medidas del troquel real en cm (las mismas del modelo 3D): dos filas, 3 o 6 columnas. */
const FONDO = 37.6, BORDE = 0.47, CARTON = 0.24, MARCO = 0.35;

/** Plano calculado: se usa mientras el render no exista o si falla. */
export function planoCalculado(tamano: TamanoCaja): PlanoCaja {
  const columnas = tamano / 2;
  const ancho = (46 * columnas) / 6 + MARCO * 2;
  const alto = FONDO + MARCO * 2;
  const paso = (ancho - (MARCO + BORDE) * 2) / columnas;
  const fila = (alto - (MARCO + BORDE) * 2) / 2;
  const pct = (v: number, de: number) => Math.round((v / de) * 1e4) / 100;
  const espacios = Array.from({ length: tamano }, (_, i) => ({
    x: pct(MARCO + BORDE + (i % columnas) * paso + CARTON / 2, ancho),
    y: pct(MARCO + BORDE + Math.floor(i / columnas) * fila + CARTON / 2, alto),
    ancho: pct(paso - CARTON, ancho),
    alto: pct(fila - CARTON, alto),
  }));
  return { proporcion: ancho / alto, caja: { x: 0, y: 0, ancho: 100, alto: 100 }, espacios, abierta: '', cerrada: '' };
}

/**
 * Cuánto del alto del espacio ocupa un envase. Los envases chicos se ven chicos, pero legibles:
 * es la proporción real suavizada, deducida de su forma y su textura (sirve para productos nuevos).
 */
export function altoEnEspacio(p: Pick<ProductoBelleza, 'textura' | 'recorte'>): number {
  const forma = p.recorte.ancho / Math.max(1, p.recorte.alto);
  if (forma > 0.75) return 0.5;                                  // potes
  if (p.textura === 'barra' || p.textura === 'arcilla') return 0.66;
  if (p.textura === 'gota') return 0.78;
  return forma < 0.36 ? 0.94 : 0.84;
}

/** Índice al que lleva una flecha del teclado dentro de la caja (dos filas); el mismo si no hay a dónde ir. */
export function moverFoco(i: number, tecla: string, tamano: TamanoCaja): number {
  const columnas = tamano / 2;
  const c = i % columnas, f = Math.floor(i / columnas);
  switch (tecla) {
    case 'ArrowLeft': return c > 0 ? i - 1 : i;
    case 'ArrowRight': return c < columnas - 1 ? i + 1 : i;
    case 'ArrowUp': return f > 0 ? i - columnas : i;
    case 'ArrowDown': return f < 1 ? i + columnas : i;
    default: return i;
  }
}
