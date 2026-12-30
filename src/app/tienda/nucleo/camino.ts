import { inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { environment } from '../../../environments/environment';

/**
 * Contador propio del camino a la compra. Suma +1 en nuestro servidor (`POST /funnel`), una sola vez por visita y paso,
 * sin identificar a nadie. Se engancha en las rutas (aquí) y en `eventos.ts` / `whatsapp.util.ts`. Nunca lanza errores
 * ni hace esperar: si no sale, no se cuenta. Visita = lo que dura la pestaña.
 */
export type PasoCamino = 'visita' | 'producto' | 'bolsa' | 'datos' | 'pedido' | 'whatsapp';

const CLAVE = 'nurevia_camino_v1';
/** Quien llega a uno pasó por los anteriores, aunque su bolsa venga de otra visita. */
const COMPRA: PasoCamino[] = ['bolsa', 'datos', 'pedido'];
/** Por si el navegador no deja guardar. */
let enMemoria: string[] = [];

export function anotarPaso(paso: PasoCamino): void {
  try {
    if (!cuenta()) return;
    const hechos = leer();
    const i = COMPRA.indexOf(paso);
    const equipo = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'celular' : 'pc';
    for (const p of new Set<PasoCamino>(['visita', ...(i < 0 ? [paso] : COMPRA.slice(0, i + 1))])) {
      if (!hechos.includes(p) && navigator.sendBeacon(`${environment.apiUrl}/funnel?paso=${p}&equipo=${equipo}`)) hechos.push(p);
    }
    enMemoria = hechos;
    sessionStorage.setItem(CLAVE, hechos.join());
  } catch { /* la tienda sigue igual */ }
}

/** Al abrir la tienda: cuenta la visita y las fichas de producto, packs incluidos. El panel no cuenta. */
export function iniciarCamino(): void {
  inject(Router).events.subscribe((e) => {
    if (!(e instanceof NavigationEnd) || e.urlAfterRedirects.startsWith('/admin')) return;
    anotarPaso(/^\/(producto|belleza|promocion)\/./.test(e.urlAfterRedirects) ? 'producto' : 'visita');
  });
}

function leer(): string[] {
  try { return sessionStorage.getItem(CLAVE)?.split(',') ?? enMemoria; } catch { return enMemoria; }
}

/** Solo clientes: ni el dueño con su panel abierto, ni robots, ni pruebas contra el servidor de verdad. */
function cuenta(): boolean {
  if (localStorage.getItem('admin_token')) return false;
  if (environment.apiUrl.includes('localhost')) return true;
  return !navigator.webdriver && !/bot|crawl|spider/i.test(navigator.userAgent) && !/^localhost$|^127\.|\.vercel\.app$/.test(location.hostname);
}
