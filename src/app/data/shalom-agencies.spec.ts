import { SHALOM_AGENCIES, SHALOM_DEPARTMENTS } from './shalom-agencies';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const deptos = new Map([...SHALOM_DEPARTMENTS, 'Ayacucho'].map((d) => [norm(d), d]));

describe('Agencias Shalom', () => {
  it('cada departamento tiene agencias y cada agencia, un departamento de la lista', () => {
    expect([...new Set(SHALOM_AGENCIES.map((a) => a.departamento))].sort()).toEqual([...SHALOM_DEPARTMENTS].sort());
    expect([...SHALOM_DEPARTMENTS].sort((a, b) => a.localeCompare(b, 'es'))).toEqual(SHALOM_DEPARTMENTS);
    expect(SHALOM_AGENCIES.length).toBe(296);
  });
  it('dentro de un departamento no se repite el nombre (el carrito busca por nombre)', () => {
    const claves = SHALOM_AGENCIES.map((a) => `${a.departamento}|${a.nombre}`);
    expect(new Set(claves).size).toBe(claves.length);
  });
  it('si la dirección termina en un departamento («…, distrito - provincia - departamento, Ref. …»), es el mismo', () => {
    let revisadas = 0;
    const mal = SHALOM_AGENCIES.filter((a) => {
      const antes = a.direccion.split(/[\s,.(]*\bref(?:erencia)?\b/i)[0];
      const dicho = deptos.get(norm(antes.split(/[-–,]/).at(-1)!.replace(/\.$/, '')));
      if (dicho) revisadas++;
      return dicho && dicho !== a.departamento;
    }).map((a) => `${a.nombre}: ${a.departamento} | ${a.direccion}`);
    expect(mal).toEqual([]);
    expect(revisadas).toBeGreaterThan(120);
  });
  it('las que no lo dicen al final de la dirección siguen en su departamento real', () => {
    const real: Record<string, string> = {
      Abancay: 'Apurímac', Ambo: 'Huánuco', 'Bagua Grande': 'Amazonas', 'Cajamarca Co': 'Cajamarca', Celendin: 'Cajamarca', 'Cruz\u00a0de Motupe': 'Lima',
      Cutervo: 'Cajamarca', 'Iquitos Co Jr. Pablo Rossell': 'Loreto', Jicamarca: 'Lima', 'La Oroya': 'Junín', 'Los Organos': 'Piura', 'Miraflores Arequipa': 'Arequipa',
      'Nueva Cajamarca': 'San Martín', 'Nuevo Lurin': 'Lima', Paijan: 'La Libertad', 'San Antonio': 'Moquegua', 'Sicuani Co Ovalo San Andres': 'Cusco',
      'Av Socabaya - Los Toritos': 'Arequipa', Tuman: 'Lambayeque', 'Av. Lampa': 'Puno', 'Aahh Santa Rosa Piura': 'Piura', 'Mi Peru': 'Callao',
    };
    for (const [nombre, d] of Object.entries(real)) expect(SHALOM_AGENCIES.filter((a) => a.nombre === nombre).map((a) => a.departamento), nombre).toEqual([d]);
  });
});
