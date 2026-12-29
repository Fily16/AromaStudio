import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { WHATSAPP_DISPLAY, openWhatsApp, waLink } from '../../../shared/whatsapp.util';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { ItemSeccion } from '../../nucleo/modelos';
import { AvisosService, BotonComponent, TonoDirective, usarEncabezado, usarSeo } from '../../ui';
import { txt } from '../servicio-comun/textos';

/** Contacto: el número a todo el ancho y un mensaje ya empezado que se puede cambiar antes de enviarlo. */
@Component({
  selector: 'n-contacto',
  imports: [BotonComponent, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="todo" nTono="#C6DE2B">
      <div class="cabeza n-marco">
        <h1 class="n-t2">{{ s().titulo }}</h1>
        <p class="n-cuerpo">{{ s().texto }}</p>
        <button class="n-enlace" type="button" (click)="copiar()">{{ copiado() ? 'Copiado' : txt(s(), 'copiar', 'Copiar número') }}</button>
      </div>
      <a class="numero n-cifra" [href]="enlace()" target="_blank" rel="noopener" [attr.aria-label]="'Escribir por WhatsApp al ' + numero" (click)="enviar($event)">{{ numero }}</a>
      <section class="n-marco" aria-label="Escribe tu mensaje">
        <div class="motivos" role="group" aria-label="Motivo">
          @for (i of motivos(); track i.id) {
            <button type="button" class="n-t3" [attr.aria-pressed]="motivo() === i.id" (click)="elegir(i)">{{ i.titulo }}</button>
          }
        </div>
        <form (submit)="enviar($event)">
          <label for="n-mensaje">{{ txt(s(), 'mensaje', 'Tu mensaje') }}</label>
          <textarea id="n-mensaje" rows="4" maxlength="700" [value]="mensaje()" (input)="escrito.set($any($event.target).value)"></textarea>
          <button nBoton type="submit" [disabled]="!mensaje().trim()">{{ s().acciones[0]?.texto || 'Abrir WhatsApp' }}</button>
        </form>
      </section>
    </div>
    @for (x of otras(); track x.id) {
      @if (x.id === 'redes') {
        <section class="redes" [attr.aria-label]="x.titulo">
          @for (r of redes(); track r.id) { <a [href]="r.url" target="_blank" rel="noopener"><span>{{ r.nombre }}</span><b class="n-t1">{{ r.usuario }}</b></a> }
        </section>
      } @else {
        <section class="n-marco suelta"><h2 class="n-t2">{{ x.titulo }}</h2><p class="n-cuerpo">{{ x.texto }}</p></section>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .todo { background: var(--n-tono); color: var(--n-tono-letra); padding-bottom: clamp(28px, 4vw, 64px); }
    .cabeza { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 28px; padding-block: clamp(20px, 3vw, 48px) 0; } .cabeza button { margin-left: auto; cursor: pointer; font-size: var(--n-t-chico); }
    .numero { display: block; padding: 0 var(--n-margen); margin-block: clamp(10px, 1.4vw, 24px) clamp(18px, 2.4vw, 40px); color: inherit; text-decoration: none; white-space: nowrap; font-size: calc((100vw - 2 * var(--n-margen)) * .216); line-height: .86; }
    .numero:focus-visible { outline-offset: -8px; }
    section.n-marco { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 20px clamp(24px, 4vw, 72px); }
    .motivos { border-bottom: 2px solid currentColor; align-self: start; }
    .motivos button { position: relative; isolation: isolate; display: flex; align-items: center; width: 100%; min-height: 58px; padding: 0 2px; border: 0; border-top: 2px solid currentColor; background: none; color: inherit; text-align: left; cursor: pointer; }
    .motivos button::before { content: ''; position: absolute; inset: 0; z-index: -1; background: var(--n-tinta); transform: scaleX(0); transform-origin: 0 50%; transition: transform var(--n-medio) var(--n-pliegue); }
    .motivos button:focus-visible { outline-offset: -5px; box-shadow: none; }
    .motivos [aria-pressed='true'] { padding-left: 16px; color: var(--n-papel); border-color: var(--n-tinta); } .motivos [aria-pressed='true']::before { transform: none; }
    @media (hover: hover) { .motivos button:hover:not([aria-pressed='true']) { padding-left: 12px; } }
    label { display: block; font-weight: 600; margin-bottom: 8px; }
    textarea { display: block; width: 100%; padding: 18px; border: 2px solid var(--n-tinta); border-radius: 0; background: #fff; color: var(--n-tinta); font-size: 1.25rem; line-height: 1.4; resize: vertical; min-height: 146px; margin-bottom: 14px; }
    .redes { display: grid; grid-template-columns: 1fr 1fr; background: var(--n-tinta); gap: 2px; }
    .redes a { padding: clamp(24px, 3.4vw, 56px) var(--n-margen); background: #fff; color: inherit; text-decoration: none; min-width: 0; } .redes b { display: block; margin-top: 8px; font-size: clamp(2rem, 1rem + 3.6vw, 5rem); }
    @media (hover: hover) { .redes a:hover b { text-decoration: underline; text-decoration-thickness: .05em; text-underline-offset: .12em; } }
    .suelta { padding-block: 48px; }
    @media (max-width: 800px) { section.n-marco, .redes { grid-template-columns: minmax(0, 1fr); } .cabeza button { margin-left: 0; } .motivos button { min-height: 52px; } }
  `,
})
export class ContactoComponent {
  private contenido = inject(ContenidoService);
  private avisos = inject(AvisosService);
  protected readonly txt = txt;
  protected readonly numero = WHATSAPP_DISPLAY;
  protected readonly s = computed(() => this.contenido.seccion('contacto', 'whatsapp'));
  protected readonly otras = computed(() => this.contenido.secciones('contacto').filter((x) => x.id !== 'whatsapp'));
  protected readonly motivos = computed(() => this.s().items.filter((i) => i.enlace?.mensaje));
  protected readonly redes = computed(() => this.contenido.tienda().redes.filter((r) => r.visible));

  protected readonly motivo = signal('');
  /** null = todavía no se escribió nada: se usa el mensaje general de tienda.json. */
  protected readonly escrito = signal<string | null>(null);
  protected readonly mensaje = computed(() => this.escrito() ?? this.s().acciones[0]?.mensaje ?? 'Hola, Nurevia. Tengo una consulta.');
  protected readonly enlace = computed(() => waLink(this.mensaje().trim()));
  protected readonly copiado = signal(false);

  constructor() {
    usarSeo('contacto');
    usarEncabezado({ tono: '#C6DE2B' });
    eventoVerPagina('Contacto');
  }
  protected elegir(i: ItemSeccion) { this.motivo.set(i.id); this.escrito.set(i.enlace!.mensaje!); }
  protected enviar(ev: Event) {
    ev.preventDefault();
    openWhatsApp(this.mensaje().trim() || undefined, { content_name: 'Contacto' });
  }
  protected async copiar() {
    try {
      await navigator.clipboard.writeText(`+51 ${WHATSAPP_DISPLAY}`);
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2500);
      this.avisos.mostrar({ ok: true, mensaje: 'Número copiado.' });
    } catch { this.avisos.mostrar({ ok: false, mensaje: `No se pudo copiar. El número es ${WHATSAPP_DISPLAY}.` }); }
  }
}
