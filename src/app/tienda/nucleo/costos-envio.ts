import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of, timeout } from 'rxjs';
import { distritoEscrito } from '../../data/distritos-lima';
import ENVIOS from '../../../../public/contenido/envios.json';
import { rellenar, soles } from './texto';

/**
 * `gratisDesde`: total de belleza desde el que la tienda paga el envío; 0 = nunca. `clase`: `exacto`, es ese monto y nada más;
 * `desde`, ese monto o más, según cuánto lleve; sin ella, un rango aproximado.
 */
export interface CostoEnvio { desde: number; hasta: number; gratisDesde: number; clase?: 'exacto' | 'desde' }
export interface Costos {
  provincia: CostoEnvio | null; distritos: Map<string, CostoEnvio>; plazo: { lima: string; provincia: string }; pagoAlRecibir: boolean;
  /** `"precioFijo": true` y un `precio` en cada rango y en provincia: se dice un solo monto por destino. */
  fijo: boolean;
  /** Con precio fijo, hasta cuántas unidades vale el de provincia. */
  hastaUnidades: number;
}

const positivo = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
const costo = (v: unknown, fijo: boolean): CostoEnvio | null => {
  const { desde, hasta, precio, gratisDesde: g } = (v ?? {}) as Partial<CostoEnvio> & { precio?: unknown }, gratisDesde = positivo(g) ? g : 0;
  if (fijo && positivo(precio)) return { desde: precio, hasta: precio, gratisDesde, clase: 'exacto' };
  return positivo(desde) && positivo(hasta) && hasta >= desde ? { desde, hasta, gratisDesde } : null;
};
/** Lee `contenido/envios.json` sin confiar en él. Un distrito mal escrito o sin rango queda «por confirmar»; si falta un solo `precio`, valen los rangos. */
export function leerCostos(json: unknown): Costos {
  const j = (json ?? {}) as { provincia?: { precio?: unknown; hastaUnidades?: unknown }; rangos?: unknown; plazo?: unknown; pagoAlRecibir?: unknown; precioFijo?: unknown }, distritos = new Map<string, CostoEnvio>();
  const rangos = Array.isArray(j.rangos) ? j.rangos : [], fijo = j.precioFijo === true && rangos.length > 0 && [j.provincia, ...rangos].every((r) => positivo((r as { precio?: unknown } | null)?.precio));
  for (const r of rangos) {
    const c = costo(r, fijo), suyos = (r as { distritos?: unknown } | null)?.distritos;
    if (c && Array.isArray(suyos)) for (const d of suyos) if (typeof d === 'string') distritos.set(distritoEscrito(d), c);
  }
  const dias = (j.plazo ?? {}) as Record<string, unknown>, dicho = (k: string) => (typeof dias[k] === 'string' ? dias[k].trim() : '');
  const lejos = costo(j.provincia, fijo), n = j.provincia?.hastaUnidades;
  // A provincia el envío se paga siempre, diga lo que diga el archivo.
  return { provincia: lejos && { ...lejos, gratisDesde: 0 }, distritos, fijo, hastaUnidades: positivo(n) ? n : 5, pagoAlRecibir: j.pagoAlRecibir === true, plazo: { lima: dicho('lima'), provincia: dicho('provincia') } };
}

/** Lo que va en lugar de `{envio_lima}`, `{envio_provincia}`… en tienda.json. Lo que cambia de redacción sale de `textos.<clave>_fijo` o `_aprox`. */
export function montosDeEnvio(c: Costos, textos: Record<string, string>): Record<string, string> {
  const de = (l: number[]) => [...new Set(l)].sort((a, b) => a - b), lima = [...c.distritos.values()], desde = de(lima.map((x) => x.desde)), hasta = de(lima.map((x) => x.hasta)), gratis = de(lima.map((x) => x.gratisDesde).filter(Boolean));
  const s = (n: number | undefined) => (n ? soles(n) : ''), monto = {
    envio_lima: c.fijo ? desde.map(soles).join(', ').replace(/, ([^,]*)$/, ' o $1') : `aprox. ${s(desde[0])} a ${s(hasta.at(-1))}`,
    envio_provincia: c.fijo ? `${s(c.provincia?.desde)} hasta ${c.hastaUnidades} unidades` : `aprox. ${s(c.provincia?.desde)}`,
    envio_lejos: s(c.provincia?.desde), envio_desde: s(desde[0]), envio_gratis: s(gratis[0]), envio_gratis_lejos: s(gratis.at(-1)),
  };
  const frase = (k: string) => rellenar(textos[`${k}_${c.fijo ? 'fijo' : 'aprox'}`] ?? '', monto);
  return { ...monto, ...Object.fromEntries(['envio_mas', 'envio_agencia', 'envio_total', 'envio_luego', 'envio_antes', 'envio_paga'].map((k) => [k, frase(k)])) };
}

/** Los costos de `envios.json`: arranca con la copia compilada y la cambia por la publicada. */
@Injectable({ providedIn: 'root' })
export class CostosEnvioService {
  readonly costos = signal(leerCostos(ENVIOS));
  constructor() {
    const http = inject(HttpClient);
    const pedir = () => http.get<unknown>('contenido/envios.json').pipe(timeout(10_000), catchError(() => of(null))).subscribe((j) => {
      const c = leerCostos(j);
      if (c.provincia && c.distritos.size) this.costos.set(c);
    });
    if (document.readyState === 'complete') pedir(); else addEventListener('load', pedir, { once: true });
  }
}
