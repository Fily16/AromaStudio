import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SHALOM_AGENCIES } from '../../../data/shalom-agencies';
import { ConsolidadoStateService } from '../../../services/consolidado-state.service';
import { waLink } from '../../../shared/whatsapp.util';
import { BorradorPedidoService } from '../../nucleo/borrador-pedido.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { eventoVerPagina } from '../../nucleo/eventos';
import { TemaPregunta } from '../../nucleo/modelos';
import { AcordeonComponent, BarraCompraComponent, BotonComponent, plazoCorto, usarSeo } from '../../ui';
import { AccionComponent } from '../servicio-comun/accion.component';
import { cuentaAgencias, ubicarAgencias } from '../../nucleo/agencias';
import { buscarPreguntas } from './buscar';

const TEMAS: Record<TemaPregunta, string> = { precios: 'Precios', comprar: 'Comprar y pagar', envios: 'Envíos', encargo: 'Por encargo', perfumes: 'Perfumes', pedido: 'Mi pedido' };
const CORTAS = 6;

/** Ayuda: buscador, cómo comprar, entrega, pago, consolidado y preguntas. Lo legal del pie también vive aquí, cuando esté escrito. */
@Component({
  selector: 'n-ayuda',
  imports: [AccionComponent, AcordeonComponent, BarraCompraComponent, BotonComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ayuda.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './ayuda.component.css'],
})
export class AyudaComponent {
  private contenido = inject(ContenidoService);
  protected readonly cs = inject(ConsolidadoStateService);
  /** Vino desde «Tus datos»: un toque y sigue donde estaba. */
  protected readonly pedido = inject(BorradorPedidoService);

  protected readonly secciones = computed(() => this.contenido.secciones('ayuda'));
  /** Con `compararPrecio` prendido, la regla de «otras tiendas» es otra. */
  protected dice(s: { id: string; texto: string }) { return s.id === 'otras-tiendas' && this.contenido.palanca('compararPrecio') ? this.contenido.t('comparar_ayuda') : s.texto; }
  /** El pie enlaza a /ayuda#<id>. */
  protected readonly legales = computed(() => this.contenido.secciones('legales').filter((s) => s.id !== 'empresa'));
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

  /* ── Agencias ── */
  protected readonly lugar = signal('');
  protected readonly todas = signal(false);
  private readonly hallazgo = computed(() => ubicarAgencias(SHALOM_AGENCIES, this.lugar()));
  protected readonly agencias = computed(() => this.hallazgo().halladas);
  protected readonly visibles = computed(() => (this.todas() ? this.agencias() : this.agencias().slice(0, CORTAS)));
  protected readonly conteo = computed(() => {
    return cuentaAgencias(this.hallazgo(), this.lugar(), (clave, v) => this.contenido.t(clave, '', v)).replace(/\. T[oó]ca.*$/, '');
  });

  /** «Cierra en 3 días» o «Abre en 5 h», según la hora del servidor; '' si no hay fecha. */
  protected readonly plazo = computed(() => {
    const abre = this.cs.announcement() === 'opens', ms = abre ? this.cs.remainingToOpenMs() : this.cs.announcement() ? this.cs.remainingMs() : null;
    return ms == null || ms <= 0 ? '' : `${abre ? 'Abre' : 'Cierra'} en ${plazoCorto(ms)}.`;
  });

  constructor() {
    usarSeo('ayuda');
    eventoVerPagina('Ayuda');
  }
  protected escribirLugar(v: string) { this.lugar.set(v); this.todas.set(false); }
}
