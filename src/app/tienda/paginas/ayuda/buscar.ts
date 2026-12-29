import { ShalomAgency } from '../../../data/shalom-agencies';
import { PreguntaFrecuente } from '../../nucleo/modelos';
import { normalizar } from '../../nucleo/texto';

/** Palabras que no ayudan a encontrar nada. */
const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'y', 'o', 'a', 'en', 'por', 'para', 'con', 'que', 'como', 'se', 'mi', 'me', 'es', 'hay', 'puedo', 'quiero']);
const palabras = (q: string) => normalizar(q).split(/[^a-z0-9]+/).filter(Boolean);

/** Preguntas que responden a lo escrito, primero las que coinciden en el enunciado. Vacío = todas en su orden. */
export function buscarPreguntas(preguntas: readonly PreguntaFrecuente[], consulta: string): PreguntaFrecuente[] {
  const todas = palabras(consulta);
  const utiles = todas.filter((p) => !VACIAS.has(p));
  const claves = (utiles.length ? utiles : todas).map((p) => (p.length > 4 ? p.replace(/(es|s)$/, '') : p));
  if (!claves.length) return [...preguntas];
  return preguntas
    .map((p, orden) => {
      const titulo = normalizar(p.pregunta), todo = `${titulo} ${normalizar(p.respuesta)}`;
      const puntos = claves.reduce((s, c) => s + (titulo.includes(c) ? 3 : todo.includes(c) ? 1 : 0), 0);
      return { p, orden, puntos, completa: claves.every((c) => todo.includes(c)) };
    })
    .filter((x) => x.completa)
    .sort((a, b) => b.puntos - a.puntos || a.orden - b.orden)
    .map((x) => x.p);
}

/**
 * Agencias por nombre o dirección, primero las que coinciden en el nombre. Sin texto, ninguna.
 * No se filtra por `departamento`: en la lista de origen muchos están mal asignados (Abancay o Puno figuran en Lima).
 */
export function buscarAgencias(agencias: readonly ShalomAgency[], consulta: string): ShalomAgency[] {
  const claves = palabras(consulta);
  if (!claves.length) return [];
  const enNombre = (a: ShalomAgency) => claves.every((c) => normalizar(a.nombre).includes(c));
  const halladas = agencias.filter((a) => { const t = normalizar(`${a.nombre} ${a.direccion}`); return claves.every((c) => t.includes(c)); });
  return [...halladas.filter(enNombre), ...halladas.filter((a) => !enNombre(a))];
}
