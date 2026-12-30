/** Lo que se envía a POST /claims. Los nombres son los del servidor: también son los `name` de los campos. */
export interface HojaReclamacion {
  type: 'RECLAMO' | 'QUEJA';
  consumerName: string; documentType: 'DNI' | 'CE' | 'PASAPORTE'; documentNumber: string;
  address: string; phone: string; email: string; responseChannel: 'CORREO' | 'CARTA';
  minor: boolean; guardianName: string; guardianAddress: string; guardianPhone: string; guardianEmail: string;
  itemType: 'PRODUCTO' | 'SERVICIO'; itemDescription: string; orderCode: string; amountPen: number | null;
  detail: string; request: string; conformity: boolean;
}
export interface Constancia { code: string; createdAt: string }

/** Qué decir cuando falta un campo o no vale. */
export const FALTA: Record<string, string> = {
  consumerName: 'Escribe tu nombre completo.',
  documentNumber: 'Revisa el número de documento. El DNI tiene 8 números.',
  email: 'Escribe un correo válido.',
  address: 'Escribe tu domicilio para enviarte la carta.',
  phone: 'Revisa el teléfono.',
  guardianName: 'Escribe el nombre del padre, madre o representante.',
  guardianPhone: 'Escribe el teléfono o el correo del padre, madre o representante.',
  guardianEmail: 'Revisa el correo del padre, madre o representante.',
  amountPen: 'Escribe el monto en soles, por ejemplo 64.50.',
  detail: 'Cuéntanos qué pasó.',
  conformity: 'Marca que estás conforme con lo que escribiste.',
};

export function leerHoja(form: HTMLFormElement): HojaReclamacion {
  const d = new FormData(form), t = (k: string) => String(d.get(k) ?? '').trim();
  const monto = parseFloat(t('amountPen').replace(',', '.'));
  const menor = d.has('minor');
  return {
    type: t('type') as HojaReclamacion['type'], consumerName: t('consumerName'),
    documentType: t('documentType') as HojaReclamacion['documentType'], documentNumber: t('documentNumber'),
    address: t('address'), phone: t('phone'), email: t('email'), responseChannel: t('responseChannel') as HojaReclamacion['responseChannel'],
    minor: menor, guardianName: t('guardianName'), guardianAddress: t('guardianAddress'), guardianPhone: t('guardianPhone'), guardianEmail: t('guardianEmail'),
    itemType: t('itemType') as HojaReclamacion['itemType'], itemDescription: t('itemDescription'), orderCode: t('orderCode'),
    amountPen: Number.isFinite(monto) ? monto : null, detail: t('detail'), request: t('request'), conformity: d.has('conformity'),
  };
}
