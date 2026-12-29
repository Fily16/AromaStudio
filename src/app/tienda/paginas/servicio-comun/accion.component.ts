import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { openWhatsApp } from '../../../shared/whatsapp.util';
import { ContenidoService } from '../../nucleo/contenido.service';
import { Enlace } from '../../nucleo/modelos';
import { BotonComponent } from '../../ui';

/** Botón hecho con un enlace editable de tienda.json: ruta interna, WhatsApp (con sus eventos) o dirección externa. */
@Component({
  selector: 'n-accion',
  imports: [BotonComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let d = destino();
    @if (d.interna) {
      <a [nBoton]="variante()" [estrella]="estrella()" [ancho]="ancho()" [routerLink]="d.ruta" [queryParams]="d.parametros" [fragment]="d.ancla">{{ enlace().texto }}</a>
    } @else {
      <a [nBoton]="variante()" [estrella]="estrella()" [ancho]="ancho()" [href]="d.href" target="_blank" rel="noopener" (click)="salir($event)">{{ enlace().texto }}</a>
    }
  `,
  styles: `:host { display: inline-block; max-width: 100%; }`,
})
export class AccionComponent {
  readonly enlace = input.required<Enlace>();
  readonly variante = input<'tinta' | 'tono' | 'papel' | 'linea'>('tinta');
  readonly estrella = input(false);
  readonly ancho = input(false);
  private contenido = inject(ContenidoService);
  protected readonly destino = computed(() => this.contenido.destino(this.enlace()));
  protected salir(ev: Event) {
    if (this.enlace().destino !== 'whatsapp') return;
    ev.preventDefault();
    openWhatsApp(this.enlace().mensaje, { content_name: this.enlace().texto });
  }
}
