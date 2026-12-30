import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of, timeout } from 'rxjs';
import { DISTRITOS_LIMA, distritoEscrito } from '../../data/distritos-lima';
import { plazo, provincia, rangos } from '../../../../public/contenido/envios.json';
import { alCambiarEnOtraPestana, guardar, leerGuardado } from './almacen';
import { soles } from './texto';

const CLAVE = 'nurevia_destino_v1';
export const PROVINCIA = 'provincia';

export interface CostoEnvio { desde: number; hasta: number }
interface Costos { provincia: CostoEnvio | null; distritos: Map<string, CostoEnvio>; plazo: { lima: string; provincia: string } }

const costo = (v: unknown): CostoEnvio | null => {
  const { desde, hasta } = (v ?? {}) as Partial<CostoEnvio>;
  return typeof desde === 'number' && typeof hasta === 'number' && desde > 0 && hasta >= desde && Number.isFinite(hasta) ? { desde, hasta } : null;
};
/** Lee `contenido/envios.json` sin confiar en él. Un distrito mal escrito o sin rango queda «por confirmar». */
export function leerCostos(json: unknown): Costos {
  const j = (json ?? {}) as { provincia?: unknown; rangos?: unknown; plazo?: unknown }, distritos = new Map<string, CostoEnvio>();
  for (const r of Array.isArray(j.rangos) ? j.rangos : []) {
    const c = costo(r), suyos = (r as { distritos?: unknown } | null)?.distritos;
    if (c && Array.isArray(suyos)) for (const d of suyos) if (typeof d === 'string') distritos.set(distritoEscrito(d), c);
  }
  const dias = (j.plazo ?? {}) as Record<string, unknown>, dicho = (k: string) => (typeof dias[k] === 'string' ? dias[k].trim() : '');
  return { provincia: costo(j.provincia), distritos, plazo: { lima: dicho('lima'), provincia: dicho('provincia') } };
}

/**
 * A dónde va el pedido y cuánto cuesta enviarlo, más o menos. Se pregunta una sola vez (ficha, bolsa o «Tus datos») y se
 * recuerda en este navegador. El monto es siempre aproximado: el exacto se confirma por WhatsApp antes de pagar.
 */
@Injectable({ providedIn: 'root' })
export class EnvioService {
  private readonly costos = signal(leerCostos({ provincia, rangos, plazo }));
  private readonly elegido = signal('');
  /** Un distrito de la lista, `PROVINCIA`, o '' si no se sabe. */
  readonly destino = this.elegido.asReadonly();
  readonly aProvincia = computed(() => this.destino() === PROVINCIA);
  /** null = sin destino, o un distrito del que no hay dato. */
  readonly costo = computed(() => this.costoDe(this.destino()));
  /** «S/ 10 a S/ 15», «S/ 20» o ''. */
  readonly rango = computed(() => this.sumadoA(0));
  /** «1 a 2 días», contados desde que se confirma el pago; '' si envios.json no lo dice. No vale para perfumes por encargo. */
  dias(destino: string): string { return !destino ? '' : this.costos().plazo[destino === PROVINCIA ? 'provincia' : 'lima']; }
  /** Lo mismo en una frase; sin destino, los dos plazos. */
  llega(destino: string): string {
    const { lima, provincia: lejos } = this.costos().plazo, d = this.dias(destino);
    return d ? `Llega en ${d} desde que confirmas el pago.` : !destino && lima && lejos ? `Llega en ${lima} a Lima y en ${lejos} a provincia, desde que confirmas el pago.` : '';
  }

  /** Para una lista, muy corto: «Llega en 1 a 2 días en Lima y 2 a 5 a provincia desde tu pago» o, con destino, su envío. */
  readonly enLista = computed(() => {
    const d = this.destino(), { lima, provincia: lejos } = this.costos().plazo, dias = this.dias(d);
    if (!d) return lima && lejos ? `Llega en ${lima} en Lima y ${lejos.replace(/ días?$/, '')} a provincia desde tu pago.` : '';
    const a = `Envío ${this.aProvincia() ? 'por Shalom' : 'a ' + d}`;
    return `${a}: ${[this.rango() && 'aprox. ' + this.rango(), dias && `en ${dias} desde tu pago`].filter(Boolean).join(', ') || 'se confirma por WhatsApp'}.`;
  });

  constructor() {
    this.leer();
    alCambiarEnOtraPestana(CLAVE, () => this.leer());
    const http = inject(HttpClient);
    const pedir = () => http.get<unknown>('contenido/envios.json').pipe(timeout(10_000), catchError(() => of(null))).subscribe((j) => {
      const c = leerCostos(j);
      if (c.provincia && c.distritos.size) this.costos.set(c);
    });
    if (document.readyState === 'complete') pedir(); else addEventListener('load', pedir, { once: true });
  }

  elegir(destino: string): void {
    const d = valido(destino);
    if (d === this.elegido()) return;
    this.elegido.set(d);
    guardar(CLAVE, { destino: d });
  }
  costoDe(destino: string): CostoEnvio | null { return destino === PROVINCIA ? this.costos().provincia : this.costos().distritos.get(destino) ?? null; }
  /** El total con el envío aproximado: «S/ 74 a S/ 79». '' si no se sabe. */
  sumadoA(total: number, c = this.costo()): string {
    return !c ? '' : c.desde === c.hasta ? soles(total + c.desde) : `${soles(total + c.desde)} a ${soles(total + c.hasta)}`;
  }

  private leer(): void {
    const d = (leerGuardado(CLAVE) as { destino?: unknown } | null)?.destino;
    this.elegido.set(typeof d === 'string' ? valido(d) : '');
  }
}

/** El distrito como va en la lista, o '' si no está. */
export function valido(destino: string): string {
  if (destino === PROVINCIA) return destino;
  const d = distritoEscrito(destino);
  return DISTRITOS_LIMA.includes(d) ? d : '';
}
