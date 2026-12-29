import { Injectable, inject, signal } from '@angular/core';
import { ContenidoService } from '../../nucleo/contenido.service';
import { DatosEscena, leerEscena } from '../../movimiento/matematica';

/**
 * Render de cada textura. Cuál tiene se decide en tienda.json (`texturas[].escena`: carpeta de `public/escenas/`, o '' si
 * todavía no hay). Así no se pregunta por archivos que no existen. Cada una se lee una sola vez.
 */
@Injectable({ providedIn: 'root' })
export class TexturaRenderService {
  private readonly contenido = inject(ContenidoService);
  private readonly datos = signal<Record<string, DatosEscena | null>>({});
  private pedidas = new Set<string>();

  /** undefined = todavía no se sabe; null = no existe (usar el respaldo). */
  escena(slug: string): DatosEscena | null | undefined { return this.datos()[slug]; }
  carpeta(slug: string): string { return this.contenido.tienda().texturas.find((t) => t.slug === slug)?.escena ?? ''; }
  fijo(slug: string): string { const d = this.escena(slug); return d?.fijo ? `escenas/${this.carpeta(slug)}/${d.fijo}` : ''; }

  pedir(slug: string): void {
    const carpeta = this.carpeta(slug), llave = `${slug}:${carpeta}`;
    if (!slug || this.pedidas.has(llave)) return;
    this.pedidas.add(llave);
    if (!carpeta) { queueMicrotask(() => this.datos.update((x) => ({ ...x, [slug]: null }))); return; }
    fetch(`escenas/${carpeta}/escena.json`)
      // El servidor de la tienda responde index.html a lo que no existe: solo sirve si de verdad es JSON.
      .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : null))
      .then((j) => leerEscena(j)).catch(() => null)
      .then((d) => this.datos.update((x) => ({ ...x, [slug]: d })));
  }
}
