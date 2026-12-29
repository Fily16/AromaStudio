import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { ApiService } from '../../../services/api.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { AvisosService } from '../../ui';

/**
 * Cómo se paga. El número de Yape sale SIEMPRE de la configuración pública (se cambia en el panel), nunca de aquí ni de
 * tienda.json. Si no llega, solo se dice que se coordina por WhatsApp. La sección `bolsa/yape` lo apaga entero.
 */
@Component({
  selector: 'n-como-pagar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="n-t3">{{ pago().titulo }}</h2>
    <p class="apoyo">{{ pago().texto }}</p>
    @if (yape(); as n) {
      @let y = seccionYape()!;
      <p class="yape"><span>{{ y.titulo }}</span><strong>{{ n }}</strong><button type="button" class="n-enlace" (click)="copiar(n)">{{ y.textos['copiar'] }}</button></p>
      <p class="nota">{{ y.texto }}</p>
    }
  `,
  styleUrl: '../servicio-comun/hoja.css',
  styles: `
    :host { display: block; margin-top: 32px; }
    .yape { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; margin-top: 10px; }
    .yape strong { font-size: 1.25rem; font-weight: 650; font-variant-numeric: tabular-nums; white-space: nowrap; }
  `,
})
export class ComoPagarComponent {
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  protected readonly pago = computed(() => this.contenido.seccion('bolsa', 'como-pagar'));
  protected readonly seccionYape = computed(() => this.contenido.secciones('bolsa').find((s) => s.id === 'yape'));
  private readonly numero = toSignal(inject(ApiService).getPublicConfig().pipe(map((c) => c.yapeNumber ?? ''), catchError(() => of(''))), { initialValue: '' });
  /** De tres en tres, como se dicta: 9 cifras. Lo que no parezca un celular no se muestra. */
  protected readonly yape = computed(() => {
    const n = this.numero().replace(/\D/g, '');
    return this.seccionYape() && n.length === 9 ? n.replace(/(\d{3})(?=\d)/g, '$1 ') : '';
  });

  protected copiar(n: string) {
    const y = this.seccionYape()!.textos;
    navigator.clipboard?.writeText(n.replace(/ /g, '')).then(
      () => this.avisos.mostrar({ ok: true, mensaje: y['copiado'] }),
      () => this.avisos.mostrar({ ok: false, mensaje: `Es el ${n}.` }),
    );
  }
}
