import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, effect, inject, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { waLink } from '../../../shared/whatsapp.util';
import { ContenidoService } from '../../nucleo/contenido.service';
import { soles } from '../../nucleo/texto';
import { BotonComponent, usarSeo } from '../../ui';
import { Constancia, FALTA, HojaReclamacion, leerHoja } from './hoja-reclamacion';
import { PROVEEDOR } from './proveedor';

/** El servidor puede tardar en despertar. */
const ESPERA_MS = 60_000;

/**
 * Libro de Reclamaciones virtual (Código de Protección y Defensa del Consumidor, art. 150; DS 011-2011-PCM y modificatorias).
 * Obligatorio solo lo que la norma pide como mínimo. Lo escrito no se guarda en el dispositivo: trae datos personales.
 */
@Component({
  selector: 'n-libro-reclamaciones',
  imports: [BotonComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './libro-reclamaciones.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './libro-reclamaciones.component.css'],
})
export class LibroReclamacionesComponent {
  private http = inject(HttpClient);
  private injector = inject(Injector);
  private host: HTMLElement = inject(ElementRef).nativeElement;

  protected readonly proveedor = PROVEEDOR;
  protected readonly soles = soles;
  protected readonly wa = waLink('Hola, Nurevia. Quiero registrar un reclamo en el Libro de Reclamaciones.');

  protected readonly documento = signal('DNI');
  protected readonly porCarta = signal(false);
  protected readonly menor = signal(false);
  protected readonly enviando = signal(false);
  /** Con `campo`, el mensaje va debajo de ese campo; sin él, junto al botón. */
  protected readonly error = signal<{ texto: string; campo?: string } | null>(null);
  /** No se pudo registrar por la conexión o el servidor: se ofrece WhatsApp. */
  protected readonly caido = signal(false);
  protected readonly lista = signal<{ hoja: HojaReclamacion; codigo: string; fecha: string } | null>(null);

  /** Reintentar lo mismo no crea otra hoja; si se cambió algo, es un envío nuevo. */
  private intento = { firma: '', clave: '' };

  constructor() {
    usarSeo('legales');
    const contenido = inject(ContenidoService), titulo = inject(Title), meta = inject(Meta);
    effect(() => {
      contenido.tienda();
      const t = 'Libro de Reclamaciones | Nurevia', d = 'Registra un reclamo o una queja sobre tu compra en Nurevia. Respondemos por escrito en 15 días hábiles como máximo.';
      titulo.setTitle(t);
      meta.updateTag({ name: 'description', content: d });
      meta.updateTag({ property: 'og:title', content: t });
      meta.updateTag({ property: 'og:description', content: d });
    });
  }

  protected enviar(ev: Event) {
    ev.preventDefault();
    if (this.enviando()) return;
    const form = ev.target as HTMLFormElement, malo = form.querySelector<HTMLInputElement>(':is(input, select, textarea):invalid');
    if (malo) return this.avisar(FALTA[malo.name] ?? 'Revisa este dato.', malo.name);
    const hoja = leerHoja(form);
    if (hoja.minor && !hoja.guardianPhone && !hoja.guardianEmail) return this.avisar(FALTA['guardianPhone'], 'guardianPhone');

    const firma = JSON.stringify(hoja);
    if (this.intento.firma !== firma) this.intento = { firma, clave: [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('') };
    this.enviando.set(true);
    this.error.set(null);
    this.caido.set(false);
    this.http.post<Constancia>(`${environment.apiUrl}/claims`, { ...hoja, requestKey: this.intento.clave }).pipe(timeout(ESPERA_MS)).subscribe({
      next: (c) => {
        this.enviando.set(false);
        this.lista.set({ hoja, codigo: c.code, fecha: new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima' }).format(new Date(c.createdAt)) });
        afterNextRender(() => { scrollTo(0, 0); this.host.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }); }, { injector: this.injector });
      },
      error: (e: unknown) => {
        this.enviando.set(false);
        const r = e instanceof HttpErrorResponse ? e : null, mensaje = r?.error?.message;
        if (r?.status === 400 && mensaje) return this.avisar(mensaje, r.error.field);
        this.caido.set(true);
        this.error.set({ texto: r?.status === 429 && mensaje ? mensaje : 'No pudimos registrar tu hoja. Lo que escribiste sigue aquí: vuelve a intentarlo.' });
      },
    });
  }

  private avisar(texto: string, campo = '') {
    this.caido.set(false);
    const donde = campo ? this.host.querySelector<HTMLElement>(`[name="${campo}"]`) : null;
    this.error.set({ texto, campo: donde?.closest('label')?.querySelector('.mal') ? campo : undefined });
    donde?.focus();
  }
  protected mal(campo: string) { const e = this.error(); return e?.campo === campo ? e.texto : ''; }
  protected limpiar() { this.error.set(null); }

  protected readonly noVacio = (t: string) => !!t;
  protected imprimir() { window.print(); }
}
