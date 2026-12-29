import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SHALOM_AGENCIES } from '../../../data/shalom-agencies';
import { ConsolidadoStateService } from '../../../services/consolidado-state.service';
import { waLink } from '../../../shared/whatsapp.util';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { TemaPregunta } from '../../nucleo/modelos';
import { AcordeonComponent, BotonComponent, ImagenComponent, TonoDirective, partesDe, usarEncabezado, usarSeo } from '../../ui';
import { AccionComponent } from '../servicio-comun/accion.component';
import { FOTOS } from '../servicio-comun/fotos';
import { foto, txt } from '../servicio-comun/textos';
import { buscarAgencias, buscarPreguntas } from './buscar';

const TEMAS: Record<TemaPregunta, string> = { cajas: 'Cajas', comprar: 'Comprar y pagar', envios: 'Envíos', encargo: 'Por encargo', perfumes: 'Perfumes', pedido: 'Mi pedido' };
const CORTAS = 6;

/** Ayuda: las instrucciones que vienen dentro de la caja. Se busca primero; debajo está la hoja desplegada. */
@Component({
  selector: 'n-ayuda',
  imports: [AccionComponent, AcordeonComponent, BotonComponent, ImagenComponent, RouterLink, TonoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ayuda.component.html',
  styleUrl: './ayuda.component.css',
})
export class AyudaComponent {
  private contenido = inject(ContenidoService);
  private catalogo = inject(CatalogoService);
  protected readonly cs = inject(ConsolidadoStateService);
  protected readonly txt = txt;

  protected readonly secciones = computed(() => this.contenido.secciones('ayuda'));
  protected readonly preguntasSec = computed(() => this.contenido.seccion('ayuda', 'preguntas'));

  /* ── Buscador ── */
  protected readonly consulta = signal('');
  private readonly preguntas = computed(() => this.contenido.tienda().preguntasFrecuentes.filter((p) => p.visible));
  protected readonly halladas = computed(() => (this.consulta().trim() ? buscarPreguntas(this.preguntas(), this.consulta()) : []));
  protected readonly aviso = computed(() => {
    if (!this.consulta().trim()) return '';
    const n = this.halladas().length;
    return n ? (n === 1 ? '1 respuesta' : `${n} respuestas`) : 'No encontramos esa pregunta. Escríbenos y te respondemos.';
  });
  protected readonly preguntar = computed(() => waLink(`Hola, Nurevia. Tengo una consulta: ${this.consulta().trim()}`));
  protected readonly temas = computed(() => (Object.keys(TEMAS) as TemaPregunta[])
    .map((id) => ({ id, nombre: TEMAS[id], preguntas: this.preguntas().filter((p) => p.tema === id) }))
    .filter((t) => t.preguntas.length));

  /* ── Hoja de instrucciones: un envase real por camino de compra ── */
  protected readonly envases = computed(() => {
    const p = this.catalogo.destacadosPerfumes();
    return { belleza: this.catalogo.belleza()[0] ?? null, inmediata: p[0] ?? null, encargo: p[1] ?? null } as Record<string, ReturnType<typeof this.catalogo.belleza>[number] | null>;
  });

  /* ── Agencias ── */
  protected readonly lugar = signal('');
  protected readonly todas = signal(false);
  protected readonly agencias = computed(() => buscarAgencias(SHALOM_AGENCIES, this.lugar()));
  protected readonly visibles = computed(() => (this.todas() ? this.agencias() : this.agencias().slice(0, CORTAS)));
  protected readonly conteo = computed(() => {
    if (!this.lugar().trim()) return '';
    const n = this.agencias().length;
    return n ? (n === 1 ? '1 agencia' : `${n} agencias`) : 'No encontramos una agencia con ese nombre. Prueba con la ciudad o el distrito.';
  });

  protected readonly fotoCierre = computed(() => foto(this.contenido.seccion('ayuda', 'contacto'), 'principal', FOTOS.celular)!);

  /* ── Consolidado ── */
  protected readonly reloj = computed(() => {
    const a = this.cs.announcement();
    const ms = a === 'opens' ? this.cs.remainingToOpenMs() : a ? this.cs.remainingMs() : null;
    return ms == null || ms <= 0 ? null : { ...partesDe(ms), texto: a === 'opens' ? 'Abre en' : 'Cierra en' };
  });

  constructor() {
    usarSeo('ayuda');
    usarEncabezado({});
    eventoVerPagina('Ayuda');
  }
  protected escribirLugar(v: string) { this.lugar.set(v); this.todas.set(false); }
}
