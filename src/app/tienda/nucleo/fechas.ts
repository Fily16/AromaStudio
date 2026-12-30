/**
 * Las fechas de «1 a 2 días» y «2 a 5 días», contadas desde hoy en Lima. No se cuentan domingos ni feriados nacionales: la tienda
 * no dice que entregue esos días, y así no se promete de más. Es una fecha estimada.
 */
const DIA = 86_400_000;
/** Feriados nacionales de fecha fija (mes-día). Jueves y Viernes Santo salen de la Pascua. */
const FIJOS = new Set(['1-1', '5-1', '6-7', '6-29', '7-23', '7-28', '7-29', '8-6', '8-30', '10-8', '11-1', '12-8', '12-9', '12-25']);
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** El día de hoy en Lima (UTC-5 todo el año), en días desde 1970. */
export const hoyEnLima = (ahora = Date.now()): number => Math.floor((ahora - 5 * 3_600_000) / DIA);

/** Domingo de Pascua de ese año, en días desde 1970. */
function pascua(a: number): number {
  const b = a % 19, c = Math.floor(a / 100), d = a % 100, h = (19 * b + c - Math.floor(c / 4) - Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (c % 4) + 2 * Math.floor(d / 4) - h - (d % 4)) % 7, m = Math.floor((b + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return Date.UTC(a, Math.floor(n / 31) - 1, (n % 31) + 1) / DIA;
}
export function noCuenta(dia: number): boolean {
  const f = new Date(dia * DIA), antes = pascua(f.getUTCFullYear()) - dia;
  return f.getUTCDay() === 0 || antes === 2 || antes === 3 || FIJOS.has(`${f.getUTCMonth() + 1}-${f.getUTCDate()}`);
}

/** Primer y último día de «2 a 5 días»; null si el plazo no trae números. */
export function llegadaEntre(plazo: string, hoy: number): [number, number] | null {
  const m = /(\d+)(?:\s*(?:a|-)\s*(\d+))?/.exec(plazo);
  if (!m) return null;
  const tras = (n: number) => { let d = hoy; while (n > 0) if (!noCuenta(++d)) n--; return d; };
  return [tras(+m[1]), tras(+(m[2] ?? m[1]))];
}

/** «entre el sáb 2 y el mié 6 de enero», «entre el jue 31 de diciembre y el sáb 2 de enero» o «el sáb 2 de enero». Sin mes, donde va corto: «entre el jue 31 y el sáb 2». */
export function fechasEnFrase([a, b]: [number, number], conMes = true): string {
  const x = new Date(a * DIA), y = new Date(b * DIA), dia = (f: Date) => `${DIAS[f.getUTCDay()]} ${f.getUTCDate()}`, mes = (f: Date) => (conMes ? ` de ${MESES[f.getUTCMonth()]}` : '');
  return a === b ? `el ${dia(x)}${mes(x)}` : `entre el ${dia(x)}${x.getUTCMonth() === y.getUTCMonth() ? '' : mes(x)} y el ${dia(y)}${mes(y)}`;
}
/** Sin el mes, para una línea que ya va llena: «jue 31 a sáb 2». */
export function fechasMinimas([a, b]: [number, number]): string {
  const c = (d: number) => { const f = new Date(d * DIA); return `${DIAS[f.getUTCDay()]} ${f.getUTCDate()}`; };
  return a === b ? c(a) : `${c(a)} a ${c(b)}`;
}
/** Para un renglón de celular: «sáb 2 ene al mié 6 ene». */
export function fechasCortas([a, b]: [number, number]): string {
  const c = (d: number) => { const f = new Date(d * DIA); return `${DIAS[f.getUTCDay()]} ${f.getUTCDate()} ${MESES[f.getUTCMonth()].slice(0, 3)}`; };
  return a === b ? c(a) : `${c(a)} al ${c(b)}`;
}
