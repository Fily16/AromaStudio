import { Injectable, signal } from '@angular/core';

/** Lo que el equipo de la persona pide: movimiento reducido, ahorro de datos, pantalla angosta. */
@Injectable({ providedIn: 'root' })
export class PreferenciasService {
  readonly quieto = this.vigilar('(prefers-reduced-motion: reduce)');
  readonly angosto = this.vigilar('(max-width: 700px)');
  readonly ahorro = signal(
    !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData,
  );

  private vigilar(consulta: string) {
    const mq = typeof matchMedia === 'function' ? matchMedia(consulta) : null;
    const s = signal(mq?.matches ?? false);
    mq?.addEventListener?.('change', (e) => s.set(e.matches));
    return s;
  }
}
