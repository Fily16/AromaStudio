/** Cálculos puros del motor de scroll (sin DOM, con pruebas en matematica.spec.ts). */

export const entre = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

/** Convierte un tramo del avance en 0..1: tramo(p, .2, .5) vale 0 antes de .2 y 1 después de .5. */
export function tramo(p: number, desde: number, hasta: number): number {
  if (hasta <= desde) return p >= hasta ? 1 : 0;
  return entre((p - desde) / (hasta - desde), 0, 1);
}

/**
 * Avance 0..1 de un bloque alto con contenido fijado.
 * `arriba`: borde superior del bloque respecto de la ventana; `tope`: donde queda pegado el contenido.
 */
export function avance(arriba: number, altoBloque: number, altoFijado: number, tope = 0): number {
  const recorrido = altoBloque - altoFijado;
  if (recorrido <= 0) return arriba <= tope ? 1 : 0;
  return entre((tope - arriba) / recorrido, 0, 1);
}

export function cuadroEn(p: number, cuadros: number): number {
  return cuadros <= 1 ? 0 : Math.round(entre(p, 0, 1) * (cuadros - 1));
}

/** Orden de descarga de grueso a fino: con pocos cuadros la escena ya se mueve completa. */
export function ordenPrecarga(cuadros: number): number[] {
  if (cuadros <= 0) return [];
  const orden = [0];
  const visto = new Set(orden);
  const poner = (i: number) => {
    if (!visto.has(i)) {
      visto.add(i);
      orden.push(i);
    }
  };
  poner(cuadros - 1);
  let salto = 1;
  while (salto * 2 < cuadros) salto *= 2;
  for (; salto >= 1; salto /= 2) for (let i = 0; i < cuadros; i += salto) poner(i);
  return orden;
}

/** Cuadro ya descargado más cercano al pedido; -1 si no hay ninguno. */
export function cuadroCercano(
  listos: ReadonlySet<number>,
  pedido: number,
  cuadros: number,
): number {
  for (let d = 0; d < cuadros; d++) {
    if (listos.has(pedido - d)) return pedido - d;
    if (listos.has(pedido + d)) return pedido + d;
  }
  return -1;
}

export interface Caja {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}
export type Encaje = 'contener' | 'cubrir';

/** Rectángulo donde se dibuja un cuadro dentro del lienzo. `foco` = punto (0..1) que se conserva. */
export function encajar(
  cuadro: { ancho: number; alto: number },
  lienzo: { ancho: number; alto: number },
  modo: Encaje = 'contener',
  foco: [number, number] = [0.5, 0.5],
): Caja {
  const ex = lienzo.ancho / cuadro.ancho;
  const ey = lienzo.alto / cuadro.alto;
  const e = modo === 'cubrir' ? Math.max(ex, ey) : Math.min(ex, ey);
  const ancho = cuadro.ancho * e;
  const alto = cuadro.alto * e;
  return { x: (lienzo.ancho - ancho) * foco[0], y: (lienzo.alto - alto) * foco[1], ancho, alto };
}

/** Ancla de escena.json: [cuadro, x % del centro, y % de la BASE, alto %] medidos sobre el cuadro. */
export type Ancla = [number, number, number, number];

/** Lleva un ancla a píxeles del lienzo: centro de la base (x, y) y alto del objeto que va encima. */
export function anclaEnLienzo(a: Ancla, dibujo: Caja): { x: number; y: number; alto: number } {
  return {
    x: dibujo.x + (a[1] / 100) * dibujo.ancho,
    y: dibujo.y + (a[2] / 100) * dibujo.alto,
    alto: (a[3] / 100) * dibujo.alto,
  };
}

/** `cuadros` solo si este juego trae otra cantidad que la general (el celular lleva menos). */
export interface JuegoCuadros {
  ruta: string;
  ancho: number;
  alto: number;
  cuadros?: number;
  /** Tramo [primero, último] en que nada cambia: solo se descarga el primero. */
  quietos?: [number, number];
}
/** Objeto que la página pone sobre un ancla: giro en grados con apoyo en la base; `capa` = orden de atrás hacia delante. */
export interface ObjetoEscena {
  slug: string;
  giro: number;
  giroMovil?: number;
  capa: number;
}
export interface DatosEscena {
  cuadros: number;
  pc: JuegoCuadros;
  movil: JuegoCuadros;
  fijo: string;
  alt: string;
  fondo?: string;
  anclas: Record<string, Ancla>;
  /** Anclas del encuadre de celular; su cuadro va en la cuenta del celular. */
  anclasMovil?: Record<string, Ancla>;
  productos?: Record<string, ObjetoEscena>;
}

/** Valida escena.json sin confiar en él; null si no sirve (se muestra la imagen fija). */
export function leerEscena(json: unknown): DatosEscena | null {
  const o = json as Record<string, unknown> | null;
  if (!o || typeof o !== 'object') return null;
  const juego = (v: unknown): JuegoCuadros | null => {
    const j = v as JuegoCuadros | null;
    return j && typeof j.ruta === 'string' && /%0?\d*d/.test(j.ruta) && j.ancho > 0 && j.alto > 0
      ? {
          ruta: j.ruta,
          ancho: j.ancho,
          alto: j.alto,
          ...(Number.isInteger(j.cuadros) && j.cuadros! > 0 ? { cuadros: j.cuadros } : {}),
          ...(Array.isArray(j.quietos) &&
          j.quietos.length === 2 &&
          j.quietos.every(Number.isInteger) &&
          j.quietos[1] > j.quietos[0]
            ? { quietos: j.quietos }
            : {}),
        }
      : null;
  };
  const pc = juego(o['pc']);
  const movil = juego(o['movil']) ?? pc;
  const cuadros = Number(o['cuadros']);
  if (!pc || !movil || !Number.isInteger(cuadros) || cuadros < 1) return null;
  const leerAnclas = (x: unknown): Record<string, Ancla> => {
    const r: Record<string, Ancla> = {};
    for (const [k, v] of Object.entries((x as object) ?? {})) {
      if (Array.isArray(v) && v.length >= 4 && v.slice(0, 4).every((n) => Number.isFinite(n)))
        r[k] = v.slice(0, 4) as Ancla;
    }
    return r;
  };
  const anclas = leerAnclas(o['anclas']);
  return {
    cuadros,
    pc,
    movil,
    anclas,
    fijo: typeof o['fijo'] === 'string' ? (o['fijo'] as string) : '',
    alt: typeof o['alt'] === 'string' ? (o['alt'] as string) : '',
    ...(o['anclasMovil'] && typeof o['anclasMovil'] === 'object'
      ? { anclasMovil: leerAnclas(o['anclasMovil']) }
      : {}),
    ...(o['productos'] && typeof o['productos'] === 'object'
      ? { productos: o['productos'] as Record<string, ObjetoEscena> }
      : {}),
    ...(typeof o['fondo'] === 'string' ? { fondo: o['fondo'] as string } : {}),
  };
}

/** Juego que toca mostrar, con su cantidad real de cuadros y sus anclas en esa misma cuenta. */
export function juegoActivo(
  d: DatosEscena,
  celular: boolean,
): { juego: JuegoCuadros; cuadros: number; anclas: Record<string, Ancla> } {
  const juego = celular ? d.movil : d.pc;
  const cuadros = juego.cuadros ?? d.cuadros;
  const propias = celular && d.movil !== d.pc && d.anclasMovil;
  if (propias) return { juego, cuadros, anclas: propias };
  const base = d.pc.cuadros ?? d.cuadros;
  if (cuadros === base) return { juego, cuadros, anclas: d.anclas };
  // Sin anclas propias: mismas posiciones, con el cuadro llevado a la cuenta de este juego.
  const k = base > 1 ? (cuadros - 1) / (base - 1) : 0;
  return {
    juego,
    cuadros,
    anclas: Object.fromEntries(
      Object.entries(d.anclas).map(([n, a]) => [
        n,
        [Math.round((a[0] - 1) * k) + 1, a[1], a[2], a[3]] as Ancla,
      ]),
    ),
  };
}

/** Índice (desde 0) del cuadro que de verdad se dibuja: dentro de un tramo quieto, siempre su primero. */
export function sinQuietos(i: number, quietos?: [number, number]): number {
  return quietos && i >= quietos[0] && i < quietos[1] ? quietos[0] - 1 : i;
}

/** 'pc/%03d.webp' con índice 0 → 'pc/001.webp' (los archivos empiezan en 001). */
export function rutaCuadro(patron: string, indice: number): string {
  return patron.replace(/%0?(\d*)d/, (_, n: string) =>
    String(indice + 1).padStart(Number(n) || 1, '0'),
  );
}
