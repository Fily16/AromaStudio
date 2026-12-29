import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { BolsaBellezaService } from '../../nucleo/bolsa-belleza.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { GananciaService } from '../../nucleo/ganancia.service';
import { leerPrecio, plural, soles } from '../../nucleo/texto';
import { AvisosService, BotonComponent } from '../../ui';
import { CampoPrecioComponent } from './campo-precio.component';
import { listaDeVenta, rellenarPrecios } from './hoja';

/** Calculadora de ganancia de lo que hay en la bolsa. Va al final y cerrada: ayuda a decidir, no hace falta para comprar. */
@Component({
  selector: 'n-ganancia-negocio',
  imports: [BotonComponent, CampoPrecioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = seccion();
    @let t = s.textos;
    @let c = g.deBolsa();
    <details>
      <summary><h2 class="n-t2">{{ s.titulo }}</h2></summary>
      @if (!c.lineas.length) { <p class="apoyo">{{ t['vacia'] }}</p> }
      @else {
        <p class="apoyo">{{ s.texto }}</p>
        <form class="llenar" novalidate (submit)="llenar($event, margen.value)">
          <label class="campo"><span>{{ t['quieres'] }}</span><input #margen type="text" inputmode="decimal" autocomplete="off" maxlength="6" placeholder="S/" [attr.aria-invalid]="mal() || null"></label>
          <button nBoton="linea" type="submit">{{ t['llenar'] }}</button>
        </form>
        @if (mal()) { <p class="nota mal" role="alert">Escribe un número mayor que 0.</p> }
        <div class="dos">
          <ul class="lineas">
            @for (l of c.lineas; track l.producto.slug) {
              <li>
                <div><b>{{ l.cantidad }} x {{ l.producto.nombreCorto }}</b><p class="nota">{{ t['cuesta'] }} {{ soles(l.costoUnidad) }} cada uno</p></div>
                <n-campo-precio [slug]="l.producto.slug" [etiqueta]="t['precio'] + ' de ' + l.producto.nombreCorto" />
                <p class="queda">@if (l.ganancia !== null) { {{ l.ganancia < 0 ? t['pierdes'] : t['ganancia'] }} <b>{{ soles(abs(l.ganancia)) }}</b> }</p>
              </li>
            }
          </ul>
          <div class="resumen">
            <dl aria-live="polite">
              <div class="fila"><dt>{{ t['inversion'] }}</dt><dd>{{ soles(c.inversion) }}</dd></div>
              @if (c.ganancia !== null) {
                <div class="fila"><dt>{{ t['ingreso'] }}</dt><dd>{{ soles(c.ingreso!) }}</dd></div>
                <div class="total"><dt>{{ c.ganancia < 0 ? t['pierdes'] : t['ganancia'] }}</dt><dd>{{ soles(abs(c.ganancia)) }}</dd></div>
              }
            </dl>
            @if (c.faltanPrecios) { <p class="nota">{{ t['falta'] }}</p> }
            @if (lista()) { <button nBoton="linea" ancho class="principal" type="button" (click)="copiar()">{{ t['copiar'] }}</button> }
            <p class="nota pie">{{ t['nota'] }}</p>
          </div>
        </div>
      }
    </details>
  `,
  styleUrl: '../servicio-comun/hoja.css',
  styles: `
    :host { display: block; margin-top: 40px; border-block: 1px solid var(--n-linea); }
    summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 68px; cursor: pointer; list-style: none; } summary::-webkit-details-marker { display: none; }
    summary::after { content: ''; flex: none; width: 10px; height: 10px; margin-right: 6px; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: translateY(-3px) rotate(45deg); } [open] > summary::after { transform: translateY(3px) rotate(225deg); }
    details[open] { padding-bottom: 32px; } .apoyo { margin-top: 0; }
    .llenar { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; margin-top: 18px; } .llenar .campo { flex: 1 1 200px; max-width: 320px; } .llenar button { min-height: 48px; }
    .mal { margin-top: 6px; color: var(--n-aviso); }
    .lineas > li { display: grid; grid-template-columns: minmax(0, 1fr) 118px; gap: 6px 14px; align-items: center; padding-block: 12px; font-size: var(--n-t-chico); line-height: 1.35; } .lineas b { font-weight: 600; }
    .queda { grid-column: 1 / -1; text-align: right; } .queda:empty { display: none; }
    .pie { margin-top: 14px; }
    @media (min-width: 560px) { .lineas > li { grid-template-columns: minmax(0, 1fr) 118px 130px; } .queda, .queda:empty { grid-column: auto; display: block; } }
  `,
})
export class GananciaNegocioComponent {
  protected readonly g = inject(GananciaService);
  private bolsa = inject(BolsaBellezaService);
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  protected readonly soles = soles;
  protected readonly abs = Math.abs;
  protected readonly mal = signal(false);
  protected readonly seccion = computed(() => this.contenido.seccion('mayorista', 'ganancia'));
  private readonly productos = computed(() => this.bolsa.renglones().map((r) => r.producto));
  protected readonly lista = computed(() => listaDeVenta(this.productos(), this.g.precios(), this.seccion().textos['titulo_lista']));
  /** Lo último que se llenó solo: un precio distinto lo escribió la persona y no se toca. */
  private puestos: Record<string, number> = {};

  protected llenar(ev: Event, texto: string) {
    ev.preventDefault();
    const margen = leerPrecio(texto);
    this.mal.set(margen === null);
    if (margen === null) return;
    const r = rellenarPrecios(this.productos(), this.bolsa.tramo(), margen, this.g.precios(), this.puestos);
    this.puestos = { ...this.puestos, ...r.puestos };
    this.g.precios.update((p) => ({ ...p, ...r.puestos }));
    if (r.propios.length) this.avisos.mostrar({ ok: true, mensaje: `No cambiamos ${plural(r.propios.length, 'precio que tú escribiste', 'precios que tú escribiste')}.` });
  }
  protected async copiar() {
    try { await navigator.clipboard.writeText(this.lista()); this.avisos.mostrar({ ok: true, mensaje: this.seccion().textos['copiada'] }); }
    catch { this.avisos.mostrar({ ok: false, mensaje: 'No se pudo copiar la lista. Prueba desde otro navegador.' }); }
  }
}
