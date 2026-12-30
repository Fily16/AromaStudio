import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Una opinión publicada. El servidor comprobó que salió de un pedido entregado y pagado. */
export interface Opinion {
  id: number; name: string; place: string | null; month: string; bought: string; rating: number; text: string; reply: string | null;
  productSlug: string | null; productId: number | null;
}
export interface Opiniones { average: number; count: number; stars: Record<string, number>; reviews: Opinion[]; }
export interface NuevaOpinion { orderCode: string; phone: string; rating: number; text: string; displayName?: string; productSlug?: string; productId?: number; }

/** De qué son: un producto de belleza, un perfume o, sin ninguno, toda la tienda. */
export interface DeQue { slug?: string; productId?: number | null; }

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
/** «2026-12» → «diciembre de 2026». */
export function mesOpinion(m: string): string { const [a, n] = m.split('-'); return MESES[+n - 1] ? `${MESES[+n - 1]} de ${a}` : ''; }
/** 4.7 → «4,7»; 5 → «5». */
export function nota(n: number): string { return `${n}`.replace('.', ','); }

/** Opiniones de compradores. Sin ninguna, o si la consulta falla, da null: en ese caso no se pinta nada. */
@Injectable({ providedIn: 'root' })
export class OpinionesService {
  private http = inject(HttpClient);
  private guardadas = new Map<string, Observable<Opiniones | null>>();

  de(que: DeQue = {}): Observable<Opiniones | null> {
    const ruta = que.slug ? `reviews?slug=${encodeURIComponent(que.slug)}` : que.productId ? `reviews?productId=${que.productId}` : 'reviews/store';
    let r = this.guardadas.get(ruta);
    if (!r) {
      r = this.http.get<Opiniones>(`${environment.apiUrl}/${ruta}`).pipe(
        timeout(60_000), map((o) => (o?.count > 0 && o.average && o.reviews?.length ? o : null)),
        catchError(() => { this.guardadas.delete(ruta); return of(null); }), shareReplay(1),
      );
      this.guardadas.set(ruta, r);
    }
    return r;
  }
  enviar(o: NuevaOpinion): Observable<{ status: string }> { return this.http.post<{ status: string }>(`${environment.apiUrl}/reviews`, o).pipe(timeout(60_000)); }
}
