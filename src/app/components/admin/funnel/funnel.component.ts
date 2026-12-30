import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FunnelCount } from '../../../models/api.models';
import { ApiService } from '../../../services/api.service';

const STEPS: [FunnelCount['step'], string][] = [
  ['visita', 'Entraron a la página'],
  ['producto', 'Vieron un producto'],
  ['bolsa', 'Tuvieron algo en la bolsa'],
  ['datos', 'Pasaron a poner sus datos'],
  ['pedido', 'Hicieron su pedido'],
  ['whatsapp', 'Abrieron WhatsApp'],
];

/** De cuántas visitas sale un pedido, por paso y equipo. Se abre desde Pedidos. */
@Component({
  selector: 'app-funnel',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <div class="adm-card adm-card-pad" style="margin-bottom:20px">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
        <h3 style="margin:0">Visitas y compras</h3>
        <select class="adm-select" style="width:auto" aria-label="Periodo" (change)="load(+$any($event.target).value)">
          <option value="7">Últimos 7 días</option>
          <option value="30" selected>Últimos 30 días</option>
          <option value="90">Últimos 90 días</option>
        </select>
      </div>
      @if (failed()) {
        <p style="color:var(--a-muted)">No se pudo cargar. Vuelve a elegir el periodo.</p>
      } @else if (!counts()) {
        <p style="color:var(--a-muted)">Cargando…</p>
      } @else if (!counts()!.length) {
        <p style="color:var(--a-muted)">Aún no hay visitas contadas en este periodo.</p>
      } @else {
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Paso</th><th>Celular</th><th>Computadora</th><th>Total</th><th>De cada 100 visitas</th></tr></thead>
            <tbody>
              @for (r of rows(); track r.label) {
                <tr>
                  <td>{{ r.label }}</td><td>{{ r.phone | number }}</td><td>{{ r.pc | number }}</td><td><b>{{ r.phone + r.pc | number }}</b></td>
                  <td>{{ r.percent == null ? '—' : (r.percent | number:'1.0-1') }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p style="margin-top:10px;font-size:.78rem;color:var(--a-muted)">
          Cada paso cuenta una vez por visita. No se guarda quién es. No cuentan las visitas del navegador donde está abierta tu sesión.
        </p>
      }
    </div>
  `,
})
export class FunnelComponent {
  private api = inject(ApiService);
  counts = signal<FunnelCount[] | null>(null);
  failed = signal(false);
  private asked = 0;

  rows = computed(() => {
    const sum = (step: string, device: string) =>
      (this.counts() ?? []).reduce((s, c) => (c.step === step && c.device === device ? s + c.total : s), 0);
    const visits = sum('visita', 'celular') + sum('visita', 'pc');
    return STEPS.map(([step, label]) => {
      const phone = sum(step, 'celular'), pc = sum(step, 'pc');
      return { label, phone, pc, percent: visits ? ((phone + pc) / visits) * 100 : null };
    });
  });

  constructor() { this.load(30); }

  load(days: number) {
    const turn = ++this.asked;
    this.failed.set(false);
    this.counts.set(null);
    this.api.getFunnel(days).subscribe({
      next: (c) => { if (turn === this.asked) this.counts.set(c); },
      error: () => { if (turn === this.asked) this.failed.set(true); },
    });
  }
}
