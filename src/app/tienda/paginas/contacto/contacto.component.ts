import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { WHATSAPP_DISPLAY, openWhatsApp, waLink } from '../../../shared/whatsapp.util';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { AvisosService, BotonComponent, usarSeo } from '../../ui';

/** Contacto: el número y un mensaje ya empezado que se puede cambiar antes de enviarlo. */
@Component({
  selector: 'n-contacto',
  imports: [BotonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = s().textos;
    <div class="hoja">
      <h1 class="n-t1">{{ s().titulo }}</h1>
      <p class="apoyo">{{ s().texto }}</p>
      <p class="numero"><a class="n-cifra" [href]="enlace()" target="_blank" rel="noopener" [attr.aria-label]="'Escribir por WhatsApp al ' + numero" (click)="enviar($event)">{{ numero }}</a>
        <button class="n-enlace" type="button" (click)="copiar()">{{ t['copiar'] }}</button></p>
      <form class="campos" (submit)="enviar($event)">
        <label class="campo"><span>{{ t['motivo'] }}</span>
          <select (change)="elegir($any($event.target).value)"><option value="">Otra consulta</option>@for (i of motivos(); track i.id) { <option [value]="i.id">{{ i.titulo }}</option> }</select></label>
        <label class="campo"><span>{{ t['mensaje'] }}</span>
          <textarea rows="4" maxlength="700" aria-describedby="n-nota-mensaje" [value]="mensaje()" (input)="escrito.set($any($event.target).value)"></textarea><small id="n-nota-mensaje">{{ t['mensaje_nota'] }}</small></label>
        <button nBoton type="submit" [disabled]="!mensaje().trim()">{{ s().acciones[0]?.texto || 'Abrir WhatsApp' }}</button>
      </form>
      @for (x of otras(); track x.id) {
        <section>
          <h2 class="n-t2">{{ x.titulo }}</h2>
          @if (x.texto) { <p class="apoyo">{{ x.texto }}</p> }
          @if (x.id === 'redes') { <ul>@for (r of redes(); track r.id) { <li><a [href]="r.url" target="_blank" rel="noopener"><span>{{ r.nombre }}</span> {{ '@' + r.usuario.replace('@', '') }}</a></li> }</ul> }
        </section>
      }
    </div>
  `,
  styleUrl: '../servicio-comun/hoja.css',
  styles: `
    .numero { display: flex; flex-wrap: wrap; align-items: center; gap: 0 20px; margin-top: 14px; } .numero a { font-size: 1.75rem; color: inherit; text-decoration: none; min-height: 44px; display: inline-flex; align-items: center; } .numero a:hover { text-decoration: underline; text-underline-offset: .2em; }
    form { max-width: 560px; margin-top: 22px; }
    section { max-width: 760px; margin-top: 40px; padding-top: 24px; border-top: 1px solid var(--n-linea); } ul { margin-top: 6px; }
    li a { display: inline-flex; align-items: center; gap: 12px; min-height: 44px; color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .25em; } li span { min-width: 84px; color: var(--n-gris); }
  `,
})
export class ContactoComponent {
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  protected readonly numero = WHATSAPP_DISPLAY;
  protected readonly s = computed(() => this.contenido.seccion('contacto', 'whatsapp'));
  protected readonly otras = computed(() => this.contenido.secciones('contacto').filter((x) => x.id !== 'whatsapp'));
  protected readonly motivos = computed(() => this.s().items.filter((i) => i.enlace?.mensaje));
  protected readonly redes = computed(() => this.contenido.tienda().redes.filter((r) => r.visible));

  /** null = todavía no se escribió nada: se usa el mensaje general de tienda.json. */
  protected readonly escrito = signal<string | null>(null);
  protected readonly mensaje = computed(() => this.escrito() ?? this.s().acciones[0]?.mensaje ?? 'Hola, Nurevia. Tengo una consulta.');
  protected readonly enlace = computed(() => waLink(this.mensaje().trim()));

  constructor() {
    usarSeo('contacto');
    eventoVerPagina('Contacto');
  }
  protected elegir(id: string) { this.escrito.set(this.motivos().find((i) => i.id === id)?.enlace?.mensaje ?? null); }
  protected enviar(ev: Event) {
    ev.preventDefault();
    openWhatsApp(this.mensaje().trim() || undefined, { content_name: 'Contacto' });
  }
  protected async copiar() {
    try {
      await navigator.clipboard.writeText(`+51 ${WHATSAPP_DISPLAY}`);
      this.avisos.mostrar({ ok: true, mensaje: 'Número copiado.' });
    } catch { this.avisos.mostrar({ ok: false, mensaje: `No se pudo copiar. El número es ${WHATSAPP_DISPLAY}.` }); }
  }
}
