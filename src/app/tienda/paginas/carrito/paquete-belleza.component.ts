import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BolsaBellezaService } from '../../nucleo/bolsa-belleza.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { soles } from '../../nucleo/texto';
import { AvisosService, BotonComponent } from '../../ui';

/** Belleza: renglones, total y pedido por WhatsApp. Versión mínima: la página se rehace en la ronda 2. */
@Component({
  selector: 'n-paquete-belleza',
  imports: [RouterLink, BotonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paquete-belleza.component.html',
  styleUrl: './paquete.css',
  styles: `
    :host { --panel: var(--n-tinta); --letra: var(--n-papel); --fondo-campo: transparent; --letra-campo: var(--n-papel); }
    .cuerpo { display: grid; gap: 34px; }
    article { margin-top: 24px; } :host-context(.uno) .doble + article { margin-top: 0; } article + article { margin-top: 40px; padding-top: 28px; border-top: 1px solid #f6f0ea40; }
    .titulo { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; margin-top: 16px; }
    .falta { font-weight: 620; }
    .recibo { list-style: none; padding: 0; margin-top: 10px; font-size: var(--n-t-chico); }
    .recibo li { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto 68px; gap: 10px; align-items: baseline; padding-block: 3px; font-variant-numeric: tabular-nums; }
    .recibo a { padding-block: 5px; } .recibo a:hover { text-decoration: underline; }
    .recibo .n, .recibo b { font-weight: 640; } .recibo b { text-align: right; } .cu { opacity: .78; }
    .baja { margin-top: 10px; font-weight: 560; }
    .mandos { display: flex; flex-wrap: wrap; align-items: center; column-gap: 24px; font-size: var(--n-t-chico); margin-top: 6px; }
    .unir { padding-bottom: 14px; } .unir button { font-weight: 620; margin-left: 6px; }
    .quien { display: grid; gap: 14px; margin: 22px 0; } .total + a { margin-top: 22px; }
    .nota { font-size: var(--n-t-chico); margin-top: 14px; }
    @container (min-width: 420px) { .quien { grid-template-columns: 1fr 1fr; } }
    @container (min-width: 900px) {
      .cuerpo { grid-template-columns: 7fr 5fr; gap: clamp(40px, 7cqi, 110px); }
      .cierre { position: sticky; top: calc(var(--n-encabezado-h) + var(--announce-h) + 28px); align-self: start; }
    }
  `,
})
export class PaqueteBellezaComponent {
  protected readonly bolsa = inject(BolsaBellezaService);
  private avisos = inject(AvisosService);
  private contenido = inject(ContenidoService);
  protected readonly soles = soles;
  protected readonly seccion = computed(() => this.contenido.seccion('bolsa', 'belleza'));
  protected readonly nombre = signal('');
  protected readonly ciudad = signal('');

  protected poner(slug: string, n: number) { const r = this.bolsa.fijar(slug, n); if (!r.ok) this.avisos.mostrar(r); }
  pedir() { this.avisos.mostrar(this.bolsa.pedirPorWhatsApp({ nombre: this.nombre(), ciudad: this.ciudad() })); }
}
