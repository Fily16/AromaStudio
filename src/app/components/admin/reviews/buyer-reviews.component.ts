import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { BuyerReview } from '../../../models/api.models';
import { ApiService } from '../../../services/api.service';

const REASONS: [NonNullable<BuyerReview['hideReason']>, string][] = [
  ['INSULTOS', 'Tiene insultos'],
  ['DATOS_PERSONALES', 'Muestra datos personales'],
  ['NO_ES_DE_LA_COMPRA', 'No habla de la compra'],
];
const TABS: [BuyerReview['status'], string][] = [['PENDIENTE', 'Por revisar'], ['PUBLICADA', 'Publicadas'], ['OCULTA', 'Ocultas']];

/** Opiniones de compradores: publicar, ocultar con motivo y responder. No se pueden editar ni crear desde aquí. */
@Component({
  selector: 'app-admin-buyer-reviews',
  standalone: true,
  imports: [DatePipe],
  template: `
    <h2 class="adm-section-title">Opiniones</h2>
    <p style="color:var(--a-muted);font-size:.88rem;margin:6px 0 16px;max-width:70ch">
      Solo escribe quien tiene un pedido entregado. Publica las buenas y las malas:
      <b>ocultar una opinión porque es mala no está permitido</b>, engaña a los compradores. A una mala, respóndele.
    </p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">
      @for (t of tabs; track t[0]) {
        <button class="adm-btn" [class.primary]="tab() === t[0]" [attr.aria-pressed]="tab() === t[0]" (click)="open(t[0])">{{ t[1] }} ({{ count(t[0]) }})</button>
      }
    </div>
    @if (error()) { <p role="alert" style="color:var(--a-danger);margin-bottom:12px">{{ error() }}</p> }
    @if (!all()) {
      @if (error()) { <button class="adm-btn" (click)="load()">Volver a cargar</button> }
      @else { <p style="color:var(--a-muted)">Cargando…</p> }
    } @else {
      @for (r of shown(); track r.id) {
        <article class="adm-card adm-card-pad" style="margin-bottom:12px">
          <div style="display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline">
            <b>{{ r.rating }} de 5 estrellas</b>
            <span>{{ r.name }}{{ r.place ? ', ' + r.place : '' }}</span>
            <span style="color:var(--a-muted);font-size:.82rem">Pedido {{ r.orderCode }} · {{ r.createdAt | date:'dd/MM/yy' }}</span>
          </div>
          <p style="color:var(--a-muted);font-size:.82rem;margin:4px 0 8px">Compró: {{ r.bought }}</p>
          <p style="white-space:pre-wrap;overflow-wrap:anywhere;margin:0">{{ r.text }}</p>
          @if (r.reply && acting() !== 'reply' + r.id) {
            <p style="margin:10px 0 0;padding:8px 12px;background:var(--a-surface-2);border-radius:8px;overflow-wrap:anywhere"><b>Nurevia respondió:</b> {{ r.reply }}</p>
          }
          @if (r.hideReason) { <p style="margin:10px 0 0;color:var(--a-warn);font-size:.86rem">Oculta: {{ reasonLabel(r.hideReason) }}</p> }

          @if (acting() === 'hide' + r.id) {
            <div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
              <select class="adm-select" style="width:auto" aria-label="Motivo para ocultarla" (change)="reason.set($any($event.target).value)">
                <option value="">Elige el motivo</option>
                @for (m of reasons; track m[0]) { <option [value]="m[0]">{{ m[1] }}</option> }
              </select>
              <button class="adm-btn danger sm" [disabled]="!reason() || busy()" (click)="act(r, 'hide', { reason: reason() })">Ocultar</button>
              <button class="adm-btn ghost sm" (click)="acting.set('')">Cancelar</button>
              <span style="flex-basis:100%;color:var(--a-warn);font-size:.82rem">Ocultarla solo por ser mala no está permitido. Si es mala pero cierta, publícala y respóndele.</span>
            </div>
          } @else if (acting() === 'reply' + r.id) {
            <div style="margin-top:12px">
              <textarea #t class="adm-input" rows="3" maxlength="600" style="width:100%" aria-label="Tu respuesta" [value]="r.reply ?? ''"
                placeholder="La verán todos junto a la opinión. No pongas datos del cliente."></textarea>
              <div style="display:flex;gap:8px;margin-top:8px">
                <button class="adm-btn primary sm" [disabled]="busy()" (click)="act(r, 'reply', { text: t.value })">Guardar respuesta</button>
                <button class="adm-btn ghost sm" (click)="acting.set('')">Cancelar</button>
              </div>
            </div>
          } @else {
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
              @if (r.status !== 'PUBLICADA') { <button class="adm-btn ok sm" [disabled]="busy()" (click)="act(r, 'publish')">Publicar</button> }
              <button class="adm-btn sm" (click)="acting.set('reply' + r.id)">{{ r.reply ? 'Cambiar respuesta' : 'Responder' }}</button>
              @if (r.status !== 'OCULTA') { <button class="adm-btn ghost sm" (click)="reason.set(''); acting.set('hide' + r.id)">Ocultar…</button> }
            </div>
          }
        </article>
      } @empty {
        <div class="adm-card adm-empty"><p>{{ tab() === 'PENDIENTE' ? 'No hay opiniones por revisar. Pídelas desde Pedidos, con el botón «Pedir opinión».' : 'No hay opiniones aquí.' }}</p></div>
      }
    }
  `,
})
export class BuyerReviewsComponent {
  private api = inject(ApiService);
  protected readonly tabs = TABS;
  protected readonly reasons = REASONS;
  all = signal<BuyerReview[] | null>(null);
  tab = signal<BuyerReview['status']>('PENDIENTE');
  /** Qué se está haciendo y con cuál: 'hide7', 'reply7' o nada. */
  acting = signal('');
  reason = signal('');
  busy = signal(false);
  error = signal('');
  shown = computed(() => (this.all() ?? []).filter((r) => r.status === this.tab()));

  constructor() { this.load(); }

  count(s: BuyerReview['status']) { return (this.all() ?? []).filter((r) => r.status === s).length; }
  reasonLabel(r: string) { return REASONS.find((m) => m[0] === r)?.[1] ?? r; }
  open(s: BuyerReview['status']) { this.tab.set(s); this.acting.set(''); }

  load() {
    this.error.set('');
    this.api.getBuyerReviews().subscribe({ next: (l) => this.all.set(l), error: () => this.error.set('No se pudieron cargar las opiniones.') });
  }

  act(r: BuyerReview, action: 'publish' | 'hide' | 'reply', body: { reason?: string; text?: string } = {}) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.api.moderateBuyerReview(r.id, action, body).subscribe({
      next: (n) => { this.all.update((l) => l!.map((x) => (x.id === n.id ? n : x))); this.acting.set(''); this.busy.set(false); },
      error: (e) => { this.error.set(e?.error?.message ?? 'No se pudo guardar. Vuelve a intentar.'); this.busy.set(false); },
    });
  }
}
