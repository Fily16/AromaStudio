import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CajaService } from '../../nucleo/caja.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { TamanoCaja } from '../../nucleo/modelos';
import { soles } from '../../nucleo/texto';
import { AvisosService, BotonComponent, PlantaCajaComponent } from '../../ui';

/** Primer paquete: las cajas de belleza, que se piden por WhatsApp. */
@Component({
  selector: 'n-paquete-cajas',
  imports: [RouterLink, BotonComponent, PlantaCajaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paquete-cajas.component.html',
  styleUrl: './paquete.css',
  styles: `
    :host { --panel: var(--n-tinta); --letra: var(--n-papel); --n-planta-tinta: #6f6e60; --n-planta-vacio: #3b3b2e; --fondo-campo: transparent; --letra-campo: var(--n-papel); }
    .cuerpo { display: grid; gap: 34px; }
    /* El envase entero dentro de su espacio (la planta interactiva lo recortaba). */
    n-planta ::ng-deep button { grid-template: 100% / 100%; }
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
export class PaqueteCajasComponent {
  readonly caja = inject(CajaService);
  private avisos = inject(AvisosService);
  private router = inject(Router);
  private contenido = inject(ContenidoService);
  protected readonly soles = soles;
  protected readonly seccion = computed(() => this.contenido.seccion('bolsa', 'cajas'));
  protected readonly nombre = signal('');
  protected readonly ciudad = signal('');
  protected readonly borrando = signal('');
  /** Pedido abierto en WhatsApp. Si la caja cambia después, vuelve a ser un pedido por enviar. */
  private readonly enviadoCon = signal('');
  private readonly firma = computed(() => JSON.stringify(this.caja.conProductos().map((c) => [c.tamano, c.espacios.map((p) => p?.slug)])));
  protected readonly enviado = computed(() => this.enviadoCon() === this.firma());

  protected quitar(indice: number, id: string) { this.caja.quitarEspacio(indice, id); }
  protected borrar(id: string) { this.caja.eliminar(id); this.borrando.set(''); }
  protected tamano(t: TamanoCaja, id: string) { this.avisos.mostrar(this.caja.cambiarTamano(t, id)); }
  irAIncompleta() { const c = this.caja.conProductos().find((x) => !x.completa); if (c) this.caja.activar(c.id); }
  protected otra() {
    const r = this.caja.nuevaCaja();
    if (!r.ok) { this.avisos.mostrar(r); return; }
    void this.router.navigateByUrl('/arma-tu-caja');
  }
  pedir() {
    const r = this.caja.pedirPorWhatsApp({ nombre: this.nombre(), ciudad: this.ciudad() });
    if (r.ok) this.enviadoCon.set(this.firma()); else this.avisos.mostrar(r);
  }
}
