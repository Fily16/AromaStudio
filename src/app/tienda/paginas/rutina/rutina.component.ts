import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { RutinaService } from '../../nucleo/rutina.service';
import { ImagenComponent, usarEncabezado, usarSeo } from '../../ui';
import { CajonesRutinaComponent } from './cajones.component';
import { aDireccion, leerDireccion } from './guia';
import { PreguntaRutinaComponent } from './pregunta.component';

/**
 * Mi rutina. Las respuestas viven en la dirección (?piel=…&objetivo=…&protector=…): el botón «atrás»
 * del celular vuelve a la pregunta anterior y el resultado se puede compartir.
 */
@Component({
  selector: 'n-rutina',
  imports: [CajonesRutinaComponent, ImagenComponent, PreguntaRutinaComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rutina.component.html',
  styleUrl: './rutina.component.css',
})
export class RutinaComponent {
  protected readonly r = inject(RutinaService);
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  private router = inject(Router);
  private parametros = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly tema = usarEncabezado({});
  protected readonly actuo = signal(false);
  protected readonly secciones = computed(() => this.contenido.secciones('rutina'));
  protected readonly pasos = computed(() => this.catalogo.pasos().map((p) => ({ ...p, productos: this.r.delPaso(p.slug) })));

  constructor() {
    usarSeo('rutina');
    eventoVerPagina('Mi rutina');
    // La dirección manda: así funcionan atrás, adelante, recargar y compartir.
    effect(() => {
      const q = this.parametros();
      const { respuestas, indice } = leerDireccion(this.r.preguntas(), (id) => q?.get(id) ?? null);
      untracked(() => {
        const termina = indice >= this.r.preguntas().length;
        this.r.respuestas.update((antes) => (indice || termina ? { ...antes, ...respuestas } : this.actuo() ? antes : {}));
        this.r.indice.set(indice);
        if (termina) this.tema({ tono: null });
        if (termina && this.actuo()) setTimeout(() => {
          scrollTo({ top: 0, behavior: 'instant' });
          document.getElementById('n-resultado')?.focus({ preventScroll: true });
        });
      });
    });
  }
  protected responder(id: string) {
    const p = this.r.pregunta();
    if (!p) return;
    this.r.respuestas.update((x) => ({ ...x, [p.id]: id }));
    this.ir(this.r.indice() + 1);
  }
  protected ir(n: number) {
    this.actuo.set(true);
    this.router.navigate([], { queryParams: aDireccion(this.r.preguntas(), this.r.respuestas(), n) });
  }
  protected repetir() {
    this.r.respuestas.set({});
    this.ir(0);
    scrollTo({ top: 0, behavior: 'instant' });
  }
}
