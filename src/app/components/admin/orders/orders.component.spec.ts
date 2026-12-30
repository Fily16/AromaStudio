import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '../../../services/api.service';
import {
  AllocationResponse, Consolidado, NsoIndexRow, NsoSummary, Order, Product, SingleSupplierPlan,
} from '../../../models/api.models';
import { OrdersComponent } from './orders.component';

function product(id: number, name: string): Product {
  return { id, brand: 'Lattafa', name, ml: 100, priceUsd: 10, weightG: 500, imageUrl: null } as Product;
}

const YARA = product(1, 'Yara');       // CON_NSO
const KHAMRAH = product(2, 'Khamrah'); // sin NSO -> bloqueado

function order(id: number, code: string, client: string, items: [Product, number][]): Order {
  return {
    id, orderCode: code, consolidadoId: 5, clientName: client, clientPhone: '987654321',
    paymentStatus: 'SEPARADO', channel: 'CONSOLIDADO', totalPen: 300, depositAmountPen: 60, remainingPen: 240,
    items: items.map(([p, q], i) => ({ id: id * 10 + i, product: p, quantity: q, unitPricePen: 100, subtotalPen: 100 * q })),
    promos: [],
  } as unknown as Order;
}

const ANA = order(1, 'AS-0001', 'Ana', [[YARA, 1], [KHAMRAH, 2]]);
const LUIS = order(2, 'AS-0002', 'Luis', [[YARA, 3]]);

function summary(): NsoSummary {
  return {
    gateEnabled: true, gateEffective: true, catalogRecords: 5, catalogActiveRecords: 5, catalogVersion: 1,
    lastUpload: null, counts: { CON_NSO: 1, EN_REVISION: 0, MARCA_CON_NSO: 0, SIN_NSO: 1, SIN_VERIFICAR: 0 },
    acceptCanCodes: true, pendingCandidates: 0, publicNow: 2, publicIfActivated: 1, codesNotInLastUpload: [],
    rematch: { running: false, processed: 0, total: 0, startedAt: null, finishedAt: null, error: null },
  };
}

const INDEX: NsoIndexRow[] = [
  { productId: 1, status: 'CON_NSO', nsoCode: 'NSOC70523-25PE', matchedBy: 'NOMBRE', locked: false, score: 1,
    country: 'PE', nsoYear: 2025, otherCanCountry: false, possiblyExpired: false },
  { productId: 2, status: 'SIN_NSO', nsoCode: null, matchedBy: null, locked: false, score: null,
    country: null, nsoYear: null, otherCanCountry: false, possiblyExpired: false },
];

const BLOCKED = [{ productId: 2, brand: 'Lattafa', name: 'Khamrah', ml: 100, quantity: 2, status: 'SIN_NSO' as const }];

function allocation(): AllocationResponse {
  return {
    consolidadoId: 5, suppliers: [], baselineTotalUsd: 0, chosenTotalUsd: 0, extraCostUsd: 0,
    zimaxxPriorityEnabled: false, zimaxxMinReached: true, zimaxxGapUsd: 0, storeFillSuggestions: [],
    unfulfillable: [], notes: [], planId: null, skipAnalysis: [], marginWarnings: [], lostSales: [],
    penaltiesUsd: 0, nsoBlocked: BLOCKED,
  };
}

function setup(orders: Order[] = [ANA, LUIS]) {
  const api: Partial<ApiService> = {
    getSellers: () => of([]),
    getPromotions: () => of([]),
    getConfig: () => of([]),
    getConsolidados: () => of([{ id: 5, status: 'CERRADO' } as Consolidado]),
    getConsolidadoOrders: () => of(orders),
    getNsoSummary: () => of(summary()),
    getNsoIndex: () => of(INDEX),
    getNsoPendingCount: () => of({ pending: 0 }),
    getAllocation: () => of(allocation()),
    getMissing: () => of([]),
  };
  TestBed.configureTestingModule({
    imports: [OrdersComponent],
    providers: [provideRouter([]), { provide: ApiService, useValue: api }],
  });
  const fixture = TestBed.createComponent(OrdersComponent);
  fixture.detectChanges();
  return { fixture, cmp: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
}

describe('OrdersComponent: «No se puede importar»', () => {
  it('muestra el grupo con cantidad y estado, y solo los clientes afectados', () => {
    const { fixture, cmp, el } = setup();
    cmp.viewAllocation();
    fixture.detectChanges();
    expect(el.textContent).toContain('No se puede importar (1)');
    expect(el.querySelector('.ord-nso .ord-nc-qty')?.textContent).toContain('×2');
    expect(el.querySelector('.ord-nso .ord-nc-meta .adm-st')?.textContent).toContain('Sin NSO');
    expect(el.querySelector('.ord-nso .ord-single-gh .adm-st')?.textContent).toContain('1 perfume · 2 unidades');
    const report = cmp.nsoBlockedReport();
    expect(report.map((r) => r.order.orderCode)).toEqual(['AS-0001']);
    expect(report[0].unavailable).toEqual([{ label: 'Lattafa Khamrah', qty: 2 }]);
  });

  it('WhatsApp con texto neutral (nunca dice NSO) al número del cliente', () => {
    const { fixture, cmp, el } = setup();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    cmp.viewAllocation();
    fixture.detectChanges();
    (el.querySelector('.ord-nso .adm-btn.wa') as HTMLButtonElement).click();
    expect(open).toHaveBeenCalledTimes(1);
    const url = String(open.mock.calls[0][0]);
    expect(url.startsWith('https://wa.me/51987654321?text=')).toBe(true);
    const text = decodeURIComponent(url.split('text=')[1]);
    expect(text).toContain('no está disponible para importación');
    expect(/\bnso\b/i.test(text)).toBe(false);
    expect(cmp.nsoNotified().has(ANA.id)).toBe(true);
    open.mockRestore();
  });

  it('modo «Solo X» usa el nsoBlocked de ese plan', () => {
    const { cmp } = setup();
    cmp.viewAllocation();
    cmp.singlePlan.set({
      consolidadoId: 5, targetSupplierId: 1, targetSupplierName: 'Zimaxx', buy: [], couldNotBuy: [],
      buyPerfumes: 0, buyUnits: 0, buySubtotalUsd: 0, nsoBlocked: [],
    } as SingleSupplierPlan);
    expect(cmp.nsoBlocked()).toEqual([]);
    expect(cmp.nsoBlockedReport()).toEqual([]);
  });

  it('chip «Sin NSO» en los ítems del pedido con el filtro activo', () => {
    const { fixture, cmp, el } = setup();
    cmp.toggleOrderDetail(ANA.id);
    fixture.detectChanges();
    const chips = el.querySelectorAll('.ord-nso-chip');
    expect(chips.length).toBe(1);
    expect(chips[0].textContent).toContain('Sin NSO');
    expect(cmp.nsoHidden(YARA.id)).toBe(false);
    expect(cmp.nsoHidden(KHAMRAH.id)).toBe(true);
  });
});

describe('OrdersComponent: productos de belleza', () => {
  const SOL = { id: 90, slug: 'sol', productName: 'Tocobo Sun Stick (18 g)', unitPricePen: 64, quantity: 3, subtotalPen: 192 };
  const base = { totalPen: 192, depositAmountPen: 0, remainingPen: 192, beautyItems: [SOL], deliveryMethod: 'LIMA', shippingAddress: 'Miraflores' };
  const fila = (el: HTMLElement, code: string) => [...el.querySelectorAll('tbody tr')].find((r) => r.textContent!.includes(code))!;

  it('muestra renglones, unidades, distrito, pago al recibir y envío gratis', () => {
    const sola = { ...order(3, 'AS-0003', 'Eva', []), ...base, channel: 'STOCK', paymentStatus: 'VERIFICADO', payOnDelivery: true, freeShipping: true } as Order;
    const { fixture, cmp, el } = setup([ANA, sola]);
    cmp.channelTab.set('STOCK');
    cmp.toggleOrderDetail(sola.id);
    fixture.detectChanges();
    const f = fila(el, 'AS-0003').textContent!;
    for (const x of ['Lima · Miraflores', 'Paga al recibir', 'Envío gratis']) expect(f).toContain(x);
    expect([cmp.orderUnits(sola), cmp.kpiUnits()]).toEqual([3, 3]);
    const detalle = el.querySelector('.ord-detail-tr')!.textContent!.replace(/\s+/g, ' ');
    for (const x of ['Tocobo Sun Stick (18 g)', 'x3', 'S/ 192.00', 'Total (3 uds)', 'Cobrar al recibirS/ 192.00, envío gratis']) expect(detalle).toContain(x);
    expect(detalle).not.toContain('Ganancia');
  });

  it('«Cobrar al recibir»: todo si es de stock; por encargo, solo la belleza', () => {
    const stock = { ...order(6, 'AS-0006', 'Sol', [[YARA, 1]]), ...base, channel: 'STOCK', totalPen: 292, payOnDelivery: true } as Order;
    const encargo = { ...stock, id: 7, orderCode: 'AS-0007', channel: 'CONSOLIDADO' } as Order;
    const { fixture, cmp, el } = setup([stock, encargo]);
    const cobro = (tab: 'STOCK' | 'CONSOLIDADO', id: number) => {
      cmp.channelTab.set(tab); cmp.expandedOrders.set(new Set([id])); fixture.detectChanges();
      return [...el.querySelectorAll('.ord-detail-total')].at(-1)!.textContent!.trim();
    };
    expect(cobro('STOCK', 6)).toBe('Cobrar al recibirS/ 292.00 + envío');
    expect(cobro('CONSOLIDADO', 7)).toBe('Cobrar al recibir (solo la belleza)S/ 192.00 + envío');
    // Con el envío calculado por el servidor, el monto es el que se cobra en la puerta.
    cmp.orders.set([stock, encargo].map((o) => ({ ...o, shippingPen: 15 }) as Order));
    expect(cobro('STOCK', 6)).toBe('Cobrar al recibirS/ 307.00 (envío S/ 15 incluido)');
    expect(cobro('CONSOLIDADO', 7)).toBe('Cobrar al recibir (solo la belleza)S/ 207.00 (envío S/ 15 incluido)');
  });

  it('si paga antes, el total con su envío; sin el dato del servidor, solo el total', () => {
    const antes = { ...order(8, 'AS-0008', 'Sol', [[YARA, 1]]), channel: 'STOCK', totalPen: 346, payOnDelivery: false } as Order;
    const { fixture, cmp, el } = setup([antes]);
    cmp.channelTab.set('STOCK'); cmp.expandedOrders.set(new Set([8]));
    const totales = (x: object) => { cmp.orders.set([{ ...antes, ...x } as Order]); fixture.detectChanges(); return [...el.querySelectorAll('.ord-detail-total')].slice(1).map((d) => d.textContent!.replace(/\s+/g, ' ').trim()); };
    expect(totales({ shippingPen: 20 })).toEqual(['Total con envío S/ 346.00 + envío S/ 20 = S/ 366.00']);
    expect(totales({ shippingPen: 0, freeShipping: true })).toEqual(['Total con envío S/ 346.00, envío gratis']);
    expect([totales({ shippingPen: null }), totales({})]).toEqual([[], []]);
  });

  it('«Pedir opinión» sale solo en pedidos terminados y abre el WhatsApp del cliente con su enlace', () => {
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    const base2 = { paymentStatus: 'PAGADO', clientPhone: '+51 955 444 333' };
    const lista = [{ ...order(1, 'AS-0001', 'Ana Pérez', [[YARA, 1]]), ...base2 }, { ...order(2, 'AS-0002', 'Luis', [[YARA, 1]]), ...base2, paymentStatus: 'PENDIENTE_RESTO' },
      { ...order(3, 'AS-0003', 'Eva', [[YARA, 1]]), ...base2, clientPhone: 'ADMIN' }] as Order[];
    const { el } = setup(lista);
    const botones = [...el.querySelectorAll('button')].filter((b) => b.textContent!.includes('Pedir opinión'));
    expect(botones.length).toBe(1);
    expect(abrir).not.toHaveBeenCalled();
    botones[0].click();
    const url = new URL(abrir.mock.calls[0][0] as string);
    expect(url.pathname).toBe('/51955444333');
    expect(url.searchParams.get('text')).toContain('Hola Ana,');
    expect(url.searchParams.get('text')).toContain('https://aromastudiope.com/opinar?codigo=AS-0001\n');
    abrir.mockRestore();
  });

  it('un pedido de tienda aceptado se marca «Entregado y cobrado» antes de pedir la opinión', () => {
    const aceptado = { ...order(1, 'AS-0001', 'Ana Pérez', [[YARA, 1]]), channel: 'STOCK', paymentStatus: 'VERIFICADO', clientPhone: '955444333' } as Order;
    const { fixture, cmp, el } = setup([aceptado, { ...aceptado, id: 2, orderCode: 'AS-0002', paymentStatus: 'PAGADO' }]);
    cmp.channelTab.set('STOCK');
    fixture.detectChanges();
    const botones = (code: string) => [...fila(el, code).querySelectorAll('button')].map((b) => b.textContent!.trim());
    expect(botones('AS-0001')).toContain('Entregado y cobrado');
    expect(botones('AS-0001')).not.toContain('Pedir opinión');
    expect(botones('AS-0002')).toContain('Pedir opinión');
    expect(botones('AS-0002')).not.toContain('Entregado y cobrado');
    // Por encargo, «verificado» ya es pago completo, salvo la belleza que se paga al recibir.
    const encargo = { ...aceptado, channel: 'CONSOLIDADO' } as Order;
    expect([cmp.canAskReview(encargo), cmp.canAskReview({ ...encargo, payOnDelivery: true })]).toEqual([true, false]);
    cmp.orders.set([{ ...encargo, payOnDelivery: true }]); cmp.channelTab.set('CONSOLIDADO'); fixture.detectChanges();
    expect(fila(el, 'AS-0001').textContent).toContain('Falta cobrar la belleza');
    expect(botones('AS-0001')).toContain('Entregado y cobrado');
  });

  it('un pedido sin belleza se ve igual que siempre', () => {
    const { fixture, cmp, el } = setup([{ ...ANA, deliveryMethod: 'LIMA', shippingAddress: null } as Order]);
    cmp.toggleOrderDetail(ANA.id);
    fixture.detectChanges();
    expect(fila(el, 'AS-0001').querySelector('.adm-pill')!.textContent).toBe('Lima');
    expect(el.querySelector('.ord-tag, .ord-beauty-line')).toBeNull();
    expect(el.querySelector('.ord-detail-tr')!.textContent).toContain('Ganancia de este pedido');
  });

  it('«A devolver» de un pedido mixto pagado no incluye la belleza', () => {
    const mixto = { ...ANA, ...base, id: 4, orderCode: 'AS-0004', totalPen: 492, paymentStatus: 'PAGADO' } as Order;
    const separado = { ...mixto, id: 5, orderCode: 'AS-0005', paymentStatus: 'SEPARADO', depositAmountPen: 60 } as Order;
    const { cmp } = setup([mixto, separado, { ...LUIS, paymentStatus: 'PAGADO' }]);
    cmp.refundFilter.set('ALL');
    expect(cmp.refundTargets().map((t) => t.paidPen)).toEqual([300, 60, 300]);
    expect(cmp.refundMessage(cmp.refundTargets()[0])).toContain('S/ 300 (pago completo de los perfumes)');
    expect(cmp.refundMessage(cmp.refundTargets()[2])).toContain('S/ 300 (pago completo)');
  });
});
