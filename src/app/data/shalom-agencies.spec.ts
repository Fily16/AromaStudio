import { SHALOM_AGENCIES, SHALOM_DEPARTMENTS } from './shalom-agencies';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const deptos = new Map(SHALOM_DEPARTMENTS.map((d) => [norm(d), d]));

describe('Agencias Shalom', () => {
  it('cada departamento tiene agencias y cada agencia, un departamento de la lista', () => {
    expect([...new Set(SHALOM_AGENCIES.map((a) => a.departamento))].sort()).toEqual([...SHALOM_DEPARTMENTS].sort());
    expect([...SHALOM_DEPARTMENTS].sort((a, b) => a.localeCompare(b, 'es'))).toEqual(SHALOM_DEPARTMENTS);
    expect(SHALOM_AGENCIES.length).toBe(513);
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
  it('nombres legibles: ni todo en mayúsculas, ni teléfonos, ni agencias de prueba, y todas con distrito y provincia', () => {
    for (const a of SHALOM_AGENCIES) {
      const t = `${a.nombre} | ${a.direccion}`;
      expect([t, /\p{Ll}/u.test(a.nombre) && /\p{Ll}/u.test(a.direccion), !!a.distrito && !!a.provincia, /\b9\d{2}[ -]?\d{3}[ -]?\d{3}\b|prueba|por definir|\\u/i.test(t)]).toEqual([t, true, true, false]);
    }
  });
});
