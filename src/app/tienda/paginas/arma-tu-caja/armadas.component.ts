import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { CajaService } from '../../nucleo/caja.service';
import { CajasArmadasService } from '../../nucleo/cajas-armadas.service';
import { Seccion } from '../../nucleo/modelos';
import { soles } from '../../nucleo/texto';
import { BotonComponent, ImagenComponent } from '../../ui';

/** Cajas de 6 ya armadas, una junto a otra: la planta con sus envases, qué criterio siguen y cuánto cuestan. */
@Component({
  selector: 'n-armadas',
  imports: [BotonComponent, ImagenComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cabeza n-marco"><h2 class="n-t2">{{ s().titulo }}</h2><p class="n-cuerpo">{{ s().texto }}</p></div>
    <ul>
      @for (m of armadas.cajas(); track m.slug) {
        @let ya = armadas.puesta(m.slug);
        <li>
          <div class="planta" role="img" [attr.aria-label]="'Lleva: ' + nombres(m.productos)">
            @for (p of m.caja.espacios; track $index) { <i [style.background]="p!.tono">@if (conFotos()) { <n-imagen [imagen]="p!.recorte" alt="" apoyo="50% 100%" /> }</i> }
          </div>
          <h3 class="n-t3">{{ m.nombre }}</h3>
          <p class="dice">{{ m.texto }}</p>
          <p class="precio"><strong class="n-cifra">{{ soles(m.caja.total) }}</strong> <span>{{ soles(m.caja.precioPromedio ?? 0) }} cada una, en promedio</span></p>
          @if (ya) { <button type="button" nBoton="linea" ancho (click)="ver.emit(ya.id)" [attr.aria-label]="t('ver', 'Ver en mi pedido') + ': ' + m.nombre">{{ t('ver', 'Ver en mi pedido') }}</button> }
          @else { <button type="button" nBoton ancho (click)="poner.emit(m.slug)" [attr.aria-label]="t('poner', 'Poner en mi caja') + ': ' + m.nombre">{{ t('poner', 'Poner en mi caja') }}</button> }
        </li>
      }
    </ul>
    @if (caja.conProductos().length) { <p class="aviso n-marco">{{ t('aviso', 'Se abre como otra caja. La que ya empezaste se queda igual.') }}</p> }
  `,
  styleUrl: './armadas.component.css',
})
export class ArmadasComponent {
  readonly s = input.required<Seccion>();
  /** Permiso para traer las fotos: primero la caja de arriba. */
  readonly fotos = input(true);
  private readonly cerca = signal(false);
  protected readonly conFotos = computed(() => this.fotos() && this.cerca());
  readonly poner = output<string>();
  readonly ver = output<string>();
  protected readonly armadas = inject(CajasArmadasService);
  protected readonly caja = inject(CajaService);
  protected readonly soles = soles;
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, salir = inject(DestroyRef);
    afterNextRender(() => {
      const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { this.cerca.set(true); io.disconnect(); } }, { rootMargin: '0px 0px -40px 0px' });
      io.observe(host);
      salir.onDestroy(() => io.disconnect());
    });
  }
  protected t(clave: string, respaldo: string) { return this.s().textos[clave] || respaldo; }
  protected nombres(ps: { nombreCorto: string }[]) { return ps.map((p) => p.nombreCorto).join(', '); }
}
