import { SHALOM_AGENCIES } from '../../data/shalom-agencies';
import { CIUDADES, agenciaPorCoordinar, casiIgual, estaPorCoordinar, recordarAgencia, ubicarAgencias } from './agencias';

const busca = (t: string) => ubicarAgencias(SHALOM_AGENCIES, t), nombres = (t: string) => busca(t).halladas.map((a) => a.nombre);
const CAPITALES = ['Chachapoyas', 'Huaraz', 'Abancay', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao', 'Cusco', 'Huancavelica', 'Huánuco', 'Ica', 'Huancayo', 'Trujillo', 'Chiclayo', 'Lima', 'Iquitos', 'Puerto Maldonado', 'Moquegua', 'Cerro de Pasco', 'Piura', 'Puno', 'Moyobamba', 'Tacna', 'Tumbes', 'Pucallpa'];
const OTRAS = ['Tarapoto', 'Ilo', 'Chincha', 'Cañete', 'Paita', 'Yurimaguas', 'Jauja', 'Quillabamba', 'Camaná', 'Mollendo', 'Juliaca', 'Chimbote', 'Sullana', 'Talara', 'Jaén', 'Bagua', 'Pisco', 'Nasca', 'Huacho', 'Barranca', 'Huaral', 'Tarma', 'La Merced', 'Satipo', 'La Oroya', 'Oxapampa', 'Tingo María', 'Andahuaylas', 'Sicuani', 'Máncora', 'Chota', 'Cutervo', 'Celendín', 'Bambamarca', 'Tocache', 'Rioja', 'Nueva Cajamarca', 'Bellavista', 'Picota', 'Ferreñafe', 'Lambayeque', 'Olmos', 'Pacasmayo', 'Virú', 'Otuzco', 'Casma', 'Caraz', 'Desaguadero', 'Azángaro', 'Espinar', 'Calca', 'Urubamba', 'Sechura', 'Huancabamba'];
/** Las que hoy no están en la lista de agencias: se dice así y el pedido sigue. */
const SIN_AGENCIA = ['Chachapoyas', 'Ayacucho', 'Huánuco', 'Cerro de Pasco', 'Moyobamba', 'Tarapoto', 'Ilo', 'Chincha', 'Cañete', 'Paita', 'Yurimaguas', 'Jauja', 'Quillabamba', 'Camaná', 'Mollendo', 'Talara'];

describe('buscar agencia por ciudad', () => {
  it('las 25 capitales y otras 54 ciudades: agencias de ahí, o que no hay y las de su departamento', () => {
    expect([CAPITALES.length, OTRAS.length]).toEqual([25, 54]);
    const todas = [...CAPITALES, ...OTRAS];
    expect(todas.filter((c) => !busca(c).hay)).toEqual(expect.arrayContaining(SIN_AGENCIA)); expect(todas.filter((c) => !busca(c).hay).length).toBe(SIN_AGENCIA.length);
    // Ni una calle con ese nombre en otra región: «Av. Cajamarca», «Av. Chachapoyas».
    for (const c of todas) expect([c, new Set(busca(c).halladas.map((a) => a.departamento)).size]).toEqual([c, c === 'Ayacucho' ? 0 : 1]);
  });
  it('cada ciudad de la tabla está comprobada contra la lista', () => {
    for (const c of CIUDADES) { const x = busca(c); expect([c, x.ciudad, x.halladas.every((a) => a.departamento === x.departamento)]).toEqual([c, c, true]); }
    // Lo que se dice de cada ciudad existe en la lista: ninguna quedó vacía por un cambio de nombre.
    expect(CIUDADES.filter((c) => !busca(c).hay).sort()).toEqual(['Ascope', 'Ayabaca', 'Ayacucho', 'Ayaviri', 'Cajabamba', 'Camaná', 'Casa Grande', 'Cañete', 'Cerro de Pasco', 'Chachapoyas', 'Chepén', 'Chincha', 'Chincha Alta', 'Chulucanas', 'Huamachuco', 'Huanta', 'Huarmey', 'Huánuco', 'Ilave', 'Ilo', 'Jauja', 'Juanjuí', 'La Convención', 'Mollendo', 'Motupe', 'Moyobamba', 'Paita', 'Quillabamba', 'San Vicente de Cañete', 'Talara', 'Tarapoto', 'Yurimaguas'].sort());
  });
  it('por su nombre común', () => {
    expect(nombres('Pucallpa')).toEqual(['Calleria Av Saenz Peña', 'Calleria Jr Jose Galvez', 'Manantay Av Aguaytia', 'Manantay Av Tupac Amaru', 'Yarinacocha Av Universitaria']);
    expect(nombres('puerto maldonado').sort()).toEqual(['Av 15 De Agosto', 'El Triunfo', 'Tambopata Av Circunvalacion', 'Tambopata Av La Joya Co']);
    expect([nombres('iquitos').length, nombres('Juliaca').every((n) => !/Costanera|Salcedo/.test(n)), nombres('El Pedregal'), nombres('mollendo')[0]]).toEqual([4, true, ['Av Colonizadores Co'], 'Matarani']);
  });
  it('sin tildes, a medio escribir, con una letra equivocada y con más palabras', () => {
    for (const t of ['PUCALLPA', 'pucall', 'pucalpa', 'pucalpla', 'agencia pucallpa', 'Pucallpa Ucayali', 'pucalllpa']) expect([t, busca(t).ciudad]).toEqual([t, 'Pucallpa']);
    expect([busca('ayacuho').ciudad, busca('tarapoto san martin').ciudad, busca('cuzco').ciudad, busca('celendim').halladas[0].nombre]).toEqual(['Ayacucho', 'Tarapoto', 'Cusco', 'Celendin']);
    expect([casiIgual('huaraz', 'huaras'), casiIgual('huaraz', 'huarza'), casiIgual('huaraz', 'huacho')]).toEqual([true, true, false]);
  });
  it('por calle, distrito o nombre de la agencia sigue igual; «ilo» no trae «kilómetro»', () => {
    expect([nombres('28 de julio').length > 0, nombres('Yarinacocha'), nombres('ilo').some((n) => /milagro|trujillo/i.test(n)), nombres('xyzw'), nombres('a'), nombres(' ')]).toEqual([true, ['Yarinacocha Av Universitaria'], false, [], [], []]);
  });
  it('por coordinar: se guarda y se reconoce', () => {
    const a = agenciaPorCoordinar('  Huanta,  *centro* ', 'Ayacucho');
    expect([a, estaPorCoordinar(a), estaPorCoordinar(SHALOM_AGENCIES[0]), recordarAgencia(SHALOM_AGENCIES, a.nombre, 'Ayacucho'), recordarAgencia(SHALOM_AGENCIES, 'Otra', 'Ica')]).toEqual([{ nombre: 'Huanta, centro (agencia por coordinar)', direccion: '', departamento: 'Ayacucho' }, true, false, a, null]);
  });
});
