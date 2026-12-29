import { normalizar } from '../tienda/nucleo/texto';

/**
 * Los 43 distritos de la provincia de Lima y los 7 del Callao, para sugerir al escribir. Se acepta cualquier otro texto.
 * INEI, «Lima Metropolitana: población proyectada, según distritos»: inei.gob.pe/…/Est/Lib0012/N53/anexo031.htm (no trae
 * Mi Perú, que es posterior: figura en el ranking de municipalidades MEF-INEI del Congreso, 30.07.2026).
 * «Lima» va como «Cercado de Lima» para no confundirlo con la ciudad.
 */
export const DISTRITOS_LIMA: readonly string[] = [
  'Ancón', 'Ate', 'Barranco', 'Breña', 'Carabayllo', 'Cercado de Lima', 'Chaclacayo', 'Chorrillos', 'Cieneguilla', 'Comas',
  'El Agustino', 'Independencia', 'Jesús María', 'La Molina', 'La Victoria', 'Lince', 'Los Olivos', 'Lurigancho', 'Lurín',
  'Magdalena del Mar', 'Miraflores', 'Pachacámac', 'Pucusana', 'Pueblo Libre', 'Puente Piedra', 'Punta Hermosa', 'Punta Negra',
  'Rímac', 'San Bartolo', 'San Borja', 'San Isidro', 'San Juan de Lurigancho', 'San Juan de Miraflores', 'San Luis',
  'San Martín de Porres', 'San Miguel', 'Santa Anita', 'Santa María del Mar', 'Santa Rosa', 'Santiago de Surco', 'Surquillo',
  'Villa El Salvador', 'Villa María del Triunfo',
  'Bellavista', 'Callao', 'Carmen de la Legua Reynoso', 'La Perla', 'La Punta', 'Mi Perú', 'Ventanilla',
];

/** «rimac» → «Rímac». Lo que no está en la lista queda como se escribió. */
export function distritoEscrito(texto: string): string {
  const t = texto.replace(/\s+/g, ' ').trim(), n = normalizar(t);
  return DISTRITOS_LIMA.find((d) => normalizar(d) === n) ?? t;
}
