import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { BuyerReview } from '../../../models/api.models';
import { ApiService } from '../../../services/api.service';
import { BuyerReviewsComponent } from './buyer-reviews.component';

const op = (id: number, extra: Partial<BuyerReview> = {}): BuyerReview => ({
  id, orderCode: `AS-000${id}`, productSlug: null, productId: null, rating: 5, text: 'Llegó bien y rápido.', name: 'Ana P.', place: 'Lima',
  bought: 'Un producto', createdAt: '2026-12-30T12:00:00Z', status: 'PENDIENTE', hideReason: null, reply: null, ...extra,
});

describe('Panel: opiniones de compradores', () => {
  const montar = (lista: BuyerReview[], moderar?: unknown) => {
    const moderateBuyerReview = vi.fn((moderar ?? ((id: number, a: string, b: { reason?: string; text?: string }) => of({
      ...lista.find((x) => x.id === id)!,
      ...(a === 'publish' ? { status: 'PUBLICADA' } : a === 'hide' ? { status: 'OCULTA', hideReason: b.reason } : { reply: b.text }),
    } as BuyerReview))) as (...x: unknown[]) => unknown);
    TestBed.configureTestingModule({
      imports: [BuyerReviewsComponent], providers: [{ provide: ApiService, useValue: { getBuyerReviews: () => of(lista), moderateBuyerReview } }],
    });
    const f = TestBed.createComponent(BuyerReviewsComponent);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const pulsar = (t: string) => { [...el.querySelectorAll('button')].find((b) => b.textContent!.trim().startsWith(t))!.click(); f.detectChanges(); };
    return { f, el, pulsar, moderateBuyerReview };
  };

  it('empieza por las pendientes y publicar la pasa a su pestaña', () => {
    const { el, pulsar, moderateBuyerReview } = montar([op(1, { rating: 1 }), op(2, { status: 'PUBLICADA' })]);
    expect(el.querySelectorAll('article').length).toBe(1);
    expect(el.textContent).toContain('1 de 5 estrellas');
    pulsar('Publicar');
    expect(moderateBuyerReview).toHaveBeenCalledWith(1, 'publish', {});
    expect(el.textContent).toContain('No hay opiniones por revisar');
    expect(el.textContent).toContain('Publicadas (2)');
  });

  it('ocultar exige motivo y avisa que ser mala no lo es', () => {
    const { f, el, pulsar, moderateBuyerReview } = montar([op(1)]);
    pulsar('Ocultar…');
    expect(el.textContent).toContain('solo por ser mala no está permitido');
    const boton = () => el.querySelector<HTMLButtonElement>('.adm-btn.danger')!;
    expect(boton().disabled).toBe(true);
    const s = el.querySelector('select')!;
    expect([...s.options].map((o) => o.value)).toEqual(['', 'INSULTOS', 'DATOS_PERSONALES', 'NO_ES_DE_LA_COMPRA']);
    s.value = 'INSULTOS'; s.dispatchEvent(new Event('change')); f.detectChanges();
    boton().click(); f.detectChanges();
    expect(moderateBuyerReview).toHaveBeenCalledWith(1, 'hide', { reason: 'INSULTOS' });
    pulsar('Ocultas');
    expect(el.textContent).toContain('Oculta: Tiene insultos');
  });

  it('responder guarda el texto; si falla lo dice y no pierde lo escrito', () => {
    const { f, el, pulsar, moderateBuyerReview } = montar([op(1)], () => throwError(() => ({ error: { message: 'Es muy larga.' } })));
    pulsar('Responder');
    el.querySelector('textarea')!.value = 'Gracias, Ana.';
    pulsar('Guardar respuesta');
    expect(moderateBuyerReview).toHaveBeenCalledWith(1, 'reply', { text: 'Gracias, Ana.' });
    expect(el.querySelector('[role=alert]')!.textContent).toContain('Es muy larga.');
    expect(el.querySelector('textarea')!.value).toBe('Gracias, Ana.');
    moderateBuyerReview.mockImplementation(() => of(op(1, { reply: 'Gracias, Ana.' })));
    pulsar('Guardar respuesta'); f.detectChanges();
    expect(el.textContent).toContain('Nurevia respondió: Gracias, Ana.');
  });
});
