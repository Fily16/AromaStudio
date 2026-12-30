import { PreguntaFrecuente } from '../../nucleo/modelos';
import { buscarPreguntas } from './buscar';

const p = (id: string, pregunta: string, respuesta: string): PreguntaFrecuente => ({ id, tema: 'comprar', pregunta, respuesta, visible: true });
const lista = [
  p('pago', '¿Cómo pago?', 'El pago se coordina por WhatsApp.'),
  p('provincia', '¿Envían a provincia?', 'Sí, por Shalom. Eliges tu agencia.'),
  p('caja', '¿Puedo pedir más de una caja?', 'Sí. Todas las cajas salen en el mismo mensaje, y el pago es uno.'),
];

describe('buscador de ayuda', () => {
  it('sin texto deja todas en su orden', () => expect(buscarPreguntas(lista, '  ').map((x) => x.id)).toEqual(['pago', 'provincia', 'caja']));
  it('no le importan tildes, mayúsculas ni signos, y pone primero el enunciado', () => {
    expect(buscarPreguntas(lista, '¿CÓMO PAGO?').map((x) => x.id)).toEqual(['pago', 'caja']);
  });
  it('entiende plurales y devuelve vacío si no hay nada', () => {
    expect(buscarPreguntas(lista, 'provincias').map((x) => x.id)).toEqual(['provincia']);
    expect(buscarPreguntas(lista, 'zapatos')).toEqual([]);
  });
});
