import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BolsaService } from '../../nucleo/bolsa.service';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { ComparadorService, FilaComparacion } from '../../nucleo/favoritos.service';
import { VistaProducto } from '../../nucleo/modelos';
import { perfilOlfativo } from '../../nucleo/perfumes';
import { soles } from '../../nucleo/texto';
import { AvisosService, BotonComponent, HojaDirective, ImagenComponent, tintaSobre, usarEncabezado, usarSeo } from '../../ui';
import { PreferenciasService } from '../../movimiento';
import { altoEnRepisa, sinFondo } from '../catalogo/partes/estante';
import { enFrase } from '../perfume/perfume.component';
import { enComun, porMedida } from './cuenta';

/** Comparar: etiqueta contra etiqueta. Hasta tres envases en la misma línea y lo que dice la ficha de cada uno, fila por fila. */
@Component({
  selector: 'n-pagina-comparar',
  imports: [BotonComponent, HojaDirective, ImagenComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './comparar.component.html',
  styleUrl: './comparar.component.css',
})
export class CompararComponent {
  protected readonly s = inject(ComparadorService);
  protected readonly bolsa = inject(BolsaService);
  private catalogo = inject(CatalogoService);
  private avisos = inject(AvisosService);
  private contenido = inject(ContenidoService);
  protected readonly prefs = inject(PreferenciasService);
  protected readonly max = ComparadorService.MAX;
  protected readonly tabla = computed(() => this.contenido.seccion('comparador', 'tabla'));
  protected readonly vacio = computed(() => this.contenido.seccion('comparador', 'vacio'));
  protected readonly esperando = computed(() => !this.s.total() && this.s.pendientes() && this.catalogo.estadoPerfumes() === 'cargando');
  protected readonly columnas = computed(() => Math.min(this.max, this.s.total() + 1));
  protected readonly soloDistinto = signal(false);

  protected readonly filas = computed<FilaComparacion[]>(() => {
    const ps = this.s.productos();
    if (!ps.length) return [];
    const fila = (etiqueta: string, valores: string[]): FilaComparacion => ({ etiqueta, valores, distintos: new Set(valores).size > 1 });
    const base = [...this.s.filas()];
    const pm = porMedida(ps.map((v) => ({ tamano: v.tamano, precio: v.precio.valor ?? 0 })));
    if (pm) base.splice(2, 0, fila(ps[0].tipo === 'belleza' ? `Por ${pm.unidad}, en caja de 6` : `Por ${pm.unidad}`, pm.valores.map((n) => soles(n))));
    if (ps[0].tipo === 'perfume') {
      const pf = ps.map((v) => perfilOlfativo(v.perfume));
      const notas = (k: 'salida' | 'corazon' | 'fondo') => pf.map((p) => p[k].map((n) => n.nombre).join(', '));
      base.push(fila('Familia', pf.map((p) => p.familia?.nombre ?? '')), fila('Salida', notas('salida')), fila('Corazón', notas('corazon')), fila('Fondo', notas('fondo')),
        fila('Ocasión sugerida', pf.map((p) => p.ocasion?.nombre ?? '')), fila('Estación sugerida', pf.map((p) => p.estaciones.map((e) => e.nombre).join(', '))));
    }
    return base.filter((f) => f.valores.some(Boolean));
  });
  protected readonly visibles = computed(() => this.filas().filter((f) => !this.soloDistinto() || this.s.total() < 2 || f.distintos));

  /** La coincidencia, dicha en una frase. */
  protected readonly comun = computed(() => {
    const ps = this.s.productos();
    if (ps.length < 2) return '';
    const listas = ps.map((v) => v.belleza ? v.belleza.ingredientes : (() => { const p = perfilOlfativo(v.perfume); return [...p.salida, ...p.corazon, ...p.fondo].map((n) => n.nombre); })());
    const c = enComun(listas).map((x) => x.toLowerCase());
    if (!c.length) return '';
    return `${ps.length === 2 ? 'Los dos' : 'Los tres'} ${ps[0].tipo === 'belleza' ? 'llevan' : 'tienen notas de'} ${enFrase(c)}.`;
  });

  /* Sumar otro */
  protected readonly eligiendo = signal(false);
  protected readonly texto = signal('');
  protected readonly opciones = computed<VistaProducto[]>(() => {
    if (!this.eligiendo()) return [];
    const puestos = this.s.productos(), primero = puestos[0];
    const base: VistaProducto[] = this.texto().trim() ? this.catalogo.buscar(this.texto())
      : primero ? [...this.catalogo.similares(primero, 60), ...this.catalogo.productos()] : this.catalogo.productos();
    return base.filter((v, i, l) => !this.s.tiene(v.clave) && (!primero || v.tipo === primero.tipo) && l.findIndex((x) => x.clave === v.clave) === i).slice(0, 40);
  });

  constructor() { usarEncabezado({}); usarSeo('comparador'); }

  /** En las filas de entrega, vacío significa que hoy no se vende así; no que falte el dato. */
  protected deCanal = (etiqueta: string) => etiqueta === 'Entrega inmediata' || etiqueta === 'Por encargo';
  protected letra = (v: VistaProducto) => tintaSobre(v.tono);
  protected alto = (v: VistaProducto) => altoEnRepisa(v.imagen);
  protected recortado = sinFondo;
  protected abrir() { this.texto.set(''); this.eligiendo.set(true); }
  protected elegir(v: VistaProducto) { const r = this.s.agregar(v); if (!r.ok) this.avisos.mostrar(r); this.eligiendo.set(false); }
  protected agregar(v: VistaProducto) {
    this.avisos.mostrar(this.bolsa.agregar(v), v.estado === 'caja' ? { texto: 'Ver mi caja', ruta: '/arma-tu-caja' } : { texto: 'Ver pedido', ruta: '/cart' });
  }
}
