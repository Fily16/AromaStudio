import { Injectable, computed, inject, signal } from '@angular/core';
import { CatalogoService } from './catalogo.service';
import { ContenidoService } from './contenido.service';
import { OpcionPregunta, PasoEditable, PasoRutina, PreguntaRutina, ProductoBelleza, VistaProducto } from './modelos';
import { normalizar } from './texto';

export interface MotivoRutina {
  tipo: 'piel' | 'objetivo' | 'paso' | 'cuidado';
  /** Frase para el cliente. */
  texto: string;
  /** Frase textual de la ficha que lo sustenta. */
  cita: string;
}
export interface Recomendacion {
  producto: VistaProducto;
  motivos: MotivoRutina[];
  /** La ficha dice para qué piel es y sirve para la que respondió. */
  indicaPiel: boolean;
  /** true si coincide con lo que respondió; false = cumple el paso, sin coincidencia especial. */
  coincide: boolean;
}
export interface PasoRecomendado {
  paso: PasoEditable;
  elegido: Recomendacion | null;
  alternativas: Recomendacion[];
  /** Solo si no hay ninguno adecuado. */
  aviso: string;
}

const RETINOIDES = ['retinal', 'retinol'];
/** Con piel sensible, un producto con retinal o retinol nunca es la primera opción: va al final y se dice por qué. */
export function cuidado(p: ProductoBelleza, piel: string | undefined): MotivoRutina | null {
  const activo = piel === 'sensible' ? RETINOIDES.find((r) => p.ingredientesSlugs.includes(r)) : undefined;
  return activo ? {
    tipo: 'cuidado', texto: `Lleva ${activo} y elegiste piel sensible: por eso no es tu primera opción.`,
    cita: p.datos.find((d) => normalizar(d).includes(activo)) ?? '',
  } : null;
}

/**
 * Evalúa UN producto contra las respuestas. null = su ficha dice que es para otros tipos de piel.
 * Solo usa datos de la ficha: el motivo siempre lleva la frase exacta.
 */
export function evaluar(p: ProductoBelleza, respuestas: OpcionPregunta[]): { nota: number; motivos: MotivoRutina[]; indicaPiel: boolean; preferencia: boolean } | null {
  const motivos: MotivoRutina[] = [];
  let nota = 0, indicaPiel = false, preferencia = false;
  const piel = respuestas.find((r) => r.piel)?.piel;
  if (piel && p.piel.length) {
    const todas = p.piel.includes('todo tipo');
    if (!todas && !p.piel.includes(piel)) return null;
    nota += todas ? 2 : 3;
    indicaPiel = true;
    motivos.push({
      tipo: 'piel', texto: todas ? 'Es para todo tipo de piel.' : `Es para piel ${piel}.`,
      cita: p.datos.find((d) => /tipo de piel|para piel/i.test(d)) ?? '',
    });
  }
  for (const r of respuestas) {
    if (!r.palabras?.length || (r.paso && r.paso !== p.paso)) continue;
    const palabras = r.palabras.map(normalizar);
    const citas = p.datos.filter((d) => palabras.some((w) => normalizar(d).includes(w)));
    if (!citas.length) continue;
    // La preferencia puesta para un paso concreto (ej. protector en barra) pesa más que el objetivo general.
    if (r.paso) preferencia = true;
    nota += (r.paso ? 6 : 4) + Math.min(citas.length - 1, 2);
    motivos.push({ tipo: 'objetivo', texto: `Elegiste «${r.texto}».`, cita: citas[0] });
  }
  return { nota, motivos, indicaPiel, preferencia };
}

export function recomendar(
  productos: VistaProducto[], pasos: PasoEditable[], respuestas: OpcionPregunta[], alternativas = 2,
): PasoRecomendado[] {
  const piel = respuestas.find((r) => r.piel)?.piel;
  return pasos.map((paso) => {
    const lista = productos
      .filter((v) => v.belleza?.paso === paso.slug && v.comprable)
      .map((producto, i) => ({ producto, i, e: evaluar(producto.belleza!, respuestas), alto: cuidado(producto.belleza!, piel) }))
      .filter((x) => x.e !== null)
      // Primero lo que pidió para ese paso (ej. protector sin brillo); luego las fichas que SÍ indican su piel; luego el resto.
      .sort((a, b) => Number(!!a.alto) - Number(!!b.alto) || Number(b.e!.preferencia) - Number(a.e!.preferencia)
        || Number(b.e!.indicaPiel) - Number(a.e!.indicaPiel) || b.e!.nota - a.e!.nota || a.i - b.i)
      .map(({ producto, e, alto }): Recomendacion & { alto: MotivoRutina | null } => ({
        producto, alto, indicaPiel: e!.indicaPiel, coincide: e!.motivos.length > 0,
        motivos: alto ? [alto, ...e!.motivos] : e!.motivos.length ? e!.motivos
          : [{ tipo: 'paso', texto: `Cubre el paso ${paso.nombre.toLowerCase()}.`, cita: producto.belleza!.datos[0] ?? '' }],
      }));
    // Si solo quedan productos con ese cuidado, no se elige ninguno: se invita a consultar.
    const elegido = lista[0] && !lista[0].alto ? lista[0] : null;
    return {
      paso, elegido, alternativas: elegido ? lista.slice(1, 1 + alternativas) : [],
      aviso: elegido ? '' : lista.length
        ? 'Lo que hoy tenemos para este paso lleva retinal o retinol, y elegiste piel sensible. Escríbenos y lo vemos contigo.'
        : piel ? `Ninguna ficha de este paso menciona piel ${piel}. Escríbenos y lo vemos contigo.`
        : 'Hoy no tenemos productos para este paso.',
    };
  });
}

/** Buscador guiado. Las preguntas se editan en `tienda.json → preguntasRutina`. */
@Injectable({ providedIn: 'root' })
export class RutinaService {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);

  readonly preguntas = computed<PreguntaRutina[]>(() => this.contenido.tienda().preguntasRutina);
  /** id de pregunta → id de opción ('' = saltada). */
  readonly respuestas = signal<Record<string, string>>({});
  readonly indice = signal(0);
  readonly pregunta = computed(() => this.preguntas()[this.indice()] ?? null);
  readonly terminado = computed(() => this.preguntas().length > 0 && this.indice() >= this.preguntas().length);

  private readonly elegidas = computed(() =>
    this.preguntas().map((p) => p.opciones.find((o) => o.id === this.respuestas()[p.id])).filter((o): o is OpcionPregunta => !!o));
  /** Resultado según lo respondido hasta ahora (sirve también para vista previa). */
  readonly rutina = computed(() => recomendar(this.catalogo.belleza(), this.contenido.tienda().pasos, this.elegidas()));
  /** Slugs elegidos, para `caja.agregarVarios()`. Solo los que se venden por caja. */
  readonly slugs = computed(() => this.rutina()
    .map((p) => p.elegido?.producto).filter((v) => v?.estado === 'caja').map((v) => v!.belleza!.slug));

  responder(opcionId: string): void {
    const p = this.pregunta();
    if (!p) return;
    this.respuestas.update((r) => ({ ...r, [p.id]: opcionId }));
    this.indice.update((i) => i + 1);
  }
  saltar(): void { this.responder(''); }
  atras(): void { this.indice.update((i) => Math.max(0, i - 1)); }
  reiniciar(): void { this.respuestas.set({}); this.indice.set(0); }

  /** Productos de un paso, sin preguntas (para mostrar los cuatro pasos). */
  delPaso(paso: PasoRutina): VistaProducto[] {
    return this.catalogo.belleza().filter((v) => v.belleza?.paso === paso);
  }
}
