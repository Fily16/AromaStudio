import { SHALOM_AGENCIES } from '../../data/shalom-agencies';
import { agenciaPorCoordinar, casiIgual, ciudades, estaPorCoordinar, recordarAgencia, ubicarAgencias } from './agencias';

const busca = (t: string) => ubicarAgencias(SHALOM_AGENCIES, t), nombres = (t: string) => busca(t).halladas.map((a) => a.nombre);
const CAPITALES = ['Chachapoyas', 'Huaraz', 'Abancay', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao', 'Cusco', 'Huancavelica', 'Huánuco', 'Ica', 'Huancayo', 'Trujillo', 'Chiclayo', 'Lima', 'Iquitos', 'Puerto Maldonado', 'Moquegua', 'Cerro de Pasco', 'Piura', 'Puno', 'Moyobamba', 'Tacna', 'Tumbes', 'Pucallpa'];
const OTRAS = ['Tarapoto', 'Ilo', 'Chincha', 'Cañete', 'Paita', 'Yurimaguas', 'Jauja', 'Quillabamba', 'Camaná', 'Mollendo', 'Juliaca', 'Chimbote', 'Sullana', 'Talara', 'Jaén', 'Bagua', 'Pisco', 'Nasca', 'Huacho', 'Barranca', 'Huaral', 'Tarma', 'La Merced', 'Satipo', 'La Oroya', 'Oxapampa', 'Tingo María', 'Andahuaylas', 'Sicuani', 'Máncora', 'Chota', 'Cutervo', 'Celendín', 'Bambamarca', 'Tocache', 'Rioja', 'Nueva Cajamarca', 'Bellavista', 'Picota', 'Ferreñafe', 'Lambayeque', 'Olmos', 'Pacasmayo', 'Virú', 'Otuzco', 'Casma', 'Caraz', 'Desaguadero', 'Azángaro', 'Espinar', 'Calca', 'Urubamba', 'Sechura', 'Huancabamba'];
describe('buscar agencia por ciudad', () => {
  it('las 25 capitales y otras 54 ciudades: todas con agencia, y la primera es de ahí', () => {
    expect([CAPITALES.length, OTRAS.length]).toEqual([25, 54]);
    const todas = [...CAPITALES, ...OTRAS];
    expect(todas.filter((c) => !busca(c).hay || busca(c).ciudad !== c)).toEqual([]);
    // Ni una calle con ese nombre en otra región: «Av. Cajamarca», «Av. Chachapoyas». Bellavista sí es distrito de tres.
    expect(todas.filter((c) => busca(c).halladas.some((a) => a.departamento !== busca(c).departamento))).toEqual(['Bellavista']);
    const lejos = todas.filter((c) => { const a = busca(c).halladas[0]; return ![a.distrito, a.provincia].includes(c); });
    expect(lejos.map((c) => `${c}: ${busca(c).halladas[0].distrito}`)).toEqual(['Puerto Maldonado: Tambopata', 'Cerro de Pasco: Chaupimarca', 'Pucallpa: Callería', 'Quillabamba: Santa Ana', 'Nasca: Nazca', 'Tingo María: Rupa Rupa']);
  });
  it('todo lugar que se reconoce lleva a agencias suyas o, si no hay, a las de su departamento', () => {
    const todos = ciudades(SHALOM_AGENCIES), sin = todos.filter((c) => !busca(c).hay);
    expect(todos.filter((c) => !busca(c).halladas.length)).toEqual([]);
    expect([sin.includes('Puquio'), sin.length > 60, busca('Puquio').departamento, busca('Puquio').halladas.every((a) => a.departamento === 'Ayacucho')]).toEqual([true, true, 'Ayacucho', true]);
  });
  it('por su nombre común', () => {
    const distritos = (t: string) => [...new Set(busca(t).halladas.map((a) => a.distrito))];
    expect([distritos('Pucallpa'), distritos('puerto maldonado'), distritos('Tarapoto')]).toEqual([['Callería', 'Yarinacocha', 'Manantay'], ['Tambopata', 'Inambari', 'Las Piedras'], ['Tarapoto', 'La Banda de Shilcayo', 'Morales']]);
    expect([distritos('El Pedregal'), distritos('mollendo'), distritos('Cañete')[0], distritos('surco')]).toEqual([['Majes'], ['Mollendo'], 'San Vicente de Cañete', ['Santiago de Surco']]);
  });
  it('sin tildes, a medio escribir, con una letra equivocada y con más palabras', () => {
    for (const t of ['PUCALLPA', 'pucall', 'pucalpa', 'pucalpla', 'agencia pucallpa', 'Pucallpa Ucayali', 'pucalllpa']) expect([t, busca(t).ciudad]).toEqual([t, 'Pucallpa']);
    expect([busca('ayacuho').ciudad, busca('tarapoto san martin').ciudad, busca('cuzco').ciudad, busca('celendim').halladas[0].nombre]).toEqual(['Ayacucho', 'Tarapoto', 'Cusco', 'Celendín']);
    expect([casiIgual('huaraz', 'huaras'), casiIgual('huaraz', 'huarza'), casiIgual('huaraz', 'huacho')]).toEqual([true, true, false]);
  });
  it('por calle, distrito o nombre de la agencia sigue igual; «ilo» no trae «kilómetro»', () => {
    expect([nombres('28 de julio').length > 0, nombres('Yarinacocha').length, nombres('ilo').some((n) => /milagro|trujillo/i.test(n)), nombres('xyzw'), nombres('a'), nombres(' ')]).toEqual([true, 3, false, [], [], []]);
  });
  it('por coordinar: se guarda y se reconoce', () => {
    const a = agenciaPorCoordinar('  Huanta,  *centro* ', 'Ayacucho');
    expect([a, estaPorCoordinar(a), estaPorCoordinar(SHALOM_AGENCIES[0]), recordarAgencia(SHALOM_AGENCIES, a.nombre, 'Ayacucho'), recordarAgencia(SHALOM_AGENCIES, 'Otra', 'Ica')]).toEqual([{ nombre: 'Huanta, centro (agencia por coordinar)', direccion: '', departamento: 'Ayacucho' }, true, false, a, null]);
  });
  it('una agencia guardada con la lista vieja se reconoce aunque hoy lleve tildes; si ya no está, se vuelve a elegir', () => {
    const r = (n: string, d: string) => recordarAgencia(SHALOM_AGENCIES, n, d);
    // La sigla «CO» ya no se muestra: se reconoce la guardada con ella, salvo si no decía cuál era; ahí se vuelve a elegir.
    expect([SHALOM_AGENCIES.some((x) => / CO\b/.test(x.nombre)), r('Tarapoto CO Jr. Alfonso Ugarte', 'San Martín')?.nombre, r('Ayacucho CO', 'Ayacucho')]).toEqual([false, 'Tarapoto: Jr. Alfonso Ugarte', null]);
    expect([r('Celendin', 'Cajamarca')?.nombre, r('Calleria Av Saenz Peña', 'Ucayali')?.distrito, r('Huaraz', 'Ancash')]).toEqual(['Celendín', 'Callería', null]);
  });
});
