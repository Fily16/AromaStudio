import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PielService } from '../../../nucleo/piel.service';
import { RutinasService } from '../../../nucleo/rutinas';
import { soles } from '../../../nucleo/texto';
import { RutinaComponent } from './rutina.component';

/** Portada: «¿Qué buscas?» y, debajo, la rutina elegida. Con una piel guardada empieza por la suya. Sin rutinas, no ocupa espacio. */
@Component({
  selector: 'n-elige-rutina',
  imports: [RouterLink, RutinaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actual(); as r) {
      <div class="n-titulo"><div><h2 class="n-t2">{{ t('titulo') }}</h2><p class="n-cuerpo">{{ t('texto') }}</p></div><a class="n-enlace pc" routerLink="/rutinas">{{ t('ver_todas') }}</a></div>
      <div class="n-marco">
        <div class="opciones" role="group" [attr.aria-label]="t('elige')">
          @for (o of todas(); track o.slug) { <button type="button" class="n-filtro" [attr.aria-pressed]="o.slug === r.slug" (click)="elegida.set(o.slug)">{{ o.nombre }} <small>{{ dinero(o.total) }}</small></button> }
        </div>
        <n-rutina chica [rutina]="r" />
        <a class="n-enlace cel" routerLink="/rutinas">{{ t('ver_todas') }}</a>
      </div>
    }
  `,
  styles: `
    :host { display: block; } .n-cuerpo { margin-top: 4px; }
    .n-filtro { display: block; text-align: center; } small { display: block; font-size: var(--n-t-minimo); font-weight: 400; } .opciones { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-bottom: 20px; } .n-filtro { white-space: normal; padding: 6px 8px; min-height: 48px; text-wrap: balance; }
    .cel { margin-top: 6px; } .pc { display: none; }
    @media (min-width: 720px) { .opciones { display: flex; flex-wrap: wrap; margin-bottom: 28px; } .n-filtro { padding-inline: 18px; } }
    @media (min-width: 1000px) { .pc { display: inline-flex; } .cel { display: none; } }
  `,
})
export class EligeRutinaComponent {
  private rutinas = inject(RutinasService);
  private piel = inject(PielService);
  protected readonly todas = this.rutinas.todas;
  protected readonly elegida = linkedSignal(() => this.rutinas.paraPiel(this.piel.piel())?.slug ?? '');
  protected readonly actual = computed(() => this.todas().find((r) => r.slug === this.elegida()) ?? this.todas()[0] ?? null);
  protected readonly dinero = soles;
  protected t(clave: string) { return this.rutinas.t(clave); }
}
