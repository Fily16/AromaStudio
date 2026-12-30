import { fechasCortas, fechasEnFrase, fechasMinimas, hoyEnLima, llegadaEntre, noCuenta } from './fechas';

describe('fechas de llegada', () => {
  const dia = (f: string) => Date.parse(f + 'T12:00:00-05:00') && hoyEnLima(Date.parse(f + 'T12:00:00-05:00'));
  const lima = (f: string) => fechasEnFrase(llegadaEntre('1 a 2 días', dia(f))!), lejos = (f: string) => fechasEnFrase(llegadaEntre('2 a 5 días', dia(f))!);

  it('fin de año: pasa de año y no cuenta el 1 de enero ni el domingo', () => {
    expect([lima('2026-12-30'), lejos('2026-12-30')]).toEqual(['entre el jue 31 de diciembre y el sáb 2 de enero', 'entre el sáb 2 y el mié 6 de enero']);
    expect(lima('2026-12-31')).toBe('entre el sáb 2 y el lun 4 de enero');
    expect(fechasCortas(llegadaEntre('2 a 5 días', dia('2026-12-30'))!)).toBe('sáb 2 ene al mié 6 ene');
  });
  it('fin de mes, sábado y domingo', () => {
    expect(lima('2027-01-29')).toBe('entre el sáb 30 de enero y el lun 1 de febrero');
    expect([lima('2027-01-09'), lima('2027-01-10')]).toEqual(['entre el lun 11 y el mar 12 de enero', 'entre el lun 11 y el mar 12 de enero']);
    expect(lejos('2028-02-26')).toBe('entre el mar 29 de febrero y el vie 3 de marzo');
  });
  it('feriados del Perú: Fiestas Patrias, diciembre y Semana Santa', () => {
    expect(lima('2026-07-27')).toBe('entre el jue 30 y el vie 31 de julio');
    expect(lima('2026-12-07')).toBe('entre el jue 10 y el vie 11 de diciembre');
    expect(lima('2027-03-24')).toBe('entre el sáb 27 y el lun 29 de marzo');
    // Pascua: 5/4/2026, 28/3/2027, 16/4/2028.
    for (const f of ['2026-04-02', '2026-04-03', '2027-03-25', '2027-03-26', '2028-04-13', '2028-04-14']) expect(noCuenta(dia(f))).toBe(true);
    expect([noCuenta(dia('2026-04-01')), noCuenta(dia('2026-04-04'))]).toEqual([false, false]);
  });
  it('el día es el de Lima, no el del celular ni el de Londres', () => {
    expect(hoyEnLima(Date.parse('2027-01-01T04:59:59Z'))).toBe(dia('2026-12-31')); expect(hoyEnLima(Date.parse('2027-01-01T05:00:00Z'))).toBe(dia('2027-01-01'));
  });
  it('sin mes, para donde va corto', () => {
    const e = llegadaEntre('1 a 2 días', dia('2026-12-30'))!, uno = llegadaEntre('1 día', dia('2027-01-11'))!;
    expect([fechasEnFrase(e, false), fechasMinimas(e), fechasEnFrase(uno, false), fechasMinimas(uno)]).toEqual(['entre el jue 31 y el sáb 2', 'jue 31 a sáb 2', 'el mar 12', 'mar 12']);
  });
  it('un solo día, y un plazo sin números no dice nada', () => {
    expect(fechasEnFrase(llegadaEntre('1 día', dia('2027-01-11'))!)).toBe('el mar 12 de enero'); expect(llegadaEntre('por confirmar', 0)).toBeNull();
  });
});
