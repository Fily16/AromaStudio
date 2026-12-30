import { Injectable, computed, inject } from '@angular/core';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { CartService } from '../../services/cart.service';
import { BolsaService } from './bolsa.service';
import { CatalogoService } from './catalogo.service';
import { Renglon, calcularBolsa } from './cuenta-bolsa';
import { ContenidoService } from './contenido.service';
import { CostoEnvio, EnvioService, PROVINCIA } from './envio.service';
import { VistaProducto } from './modelos';
import { RegaloService } from './regalo.service';
import { montosEnteros, soles } from './texto';

/**
 * Qué se paga y cuándo: `stock` (belleza y perfumes en stock), todo al recibir en Lima; `encargo`, el perfume se separa con un
 * adelanto; `mixto`, belleza al recibir y perfumes por encargo antes.
 */
export type QueSePaga = 'stock' | 'encargo' | 'mixto';

/** Regla ÚNICA del envío gratis: el total de belleza (nunca los perfumes) llega al monto de ese destino. */
export const envioGratis = (costo: CostoEnvio | null, belleza: number): boolean => !!costo?.gratisDesde && belleza >= costo.gratisDesde;

/**
 * Lo que cambia según a dónde va el pedido y cuánta belleza lleva: envío gratis y pago al recibir. Lo usan la ficha, la
 * bolsa y «Tus datos», para que el total diga lo mismo en todos lados. El servidor aplica la misma regla.
 */
@Injectable({ providedIn: 'root' })
export class CondicionesService {
  private envio = inject(EnvioService);
  private belleza = inject(BolsaBellezaService);
  private catalogo = inject(CatalogoService);
  private contenido = inject(ContenidoService);
  private cart = inject(CartService);
  private bolsa = inject(BolsaService);
  private regalo = inject(RegaloService);

  /** Va a provincia y todo lo que se registra ahora está en stock: paga el envío al pedir y el resto cuando llega. */
  readonly conAdelanto = computed(() => this.envio.adelanto() && this.envio.aProvincia() && this.sinEncargo());
  /** Nada de lo que se registra ahora es por encargo. */
  readonly sinEncargo = computed(() => this.cart.isEmpty() || this.cart.catalogType() !== 'CONSOLIDADO' || !!this.bolsa.cierre()?.soloBelleza);
  /** Los dos montos de ese total (sin envío). `envio`: «S/ 20» o, con más unidades de las que cubre el precio, «desde S/ 20». */
  partes(total: number, c = this.envio.costoDe(PROVINCIA)) { return { envio: this.envio.sumadoA(0, c), resto: soles(total), exacto: c?.clase === 'exacto' }; }
  /** «Pagas S/ 20 ahora y S/ 64 cuando llega a tu agencia.» Sin total, «el resto». */
  frase(total: number | null, c = this.envio.costoDe(PROVINCIA)): string {
    const p = this.partes(total ?? 0, c);
    return this.contenido.t(p.exacto ? 'adelanto' : 'adelanto_desde', '', { envio: p.envio, resto: total ? p.resto : 'el resto' });
  }
  /** De qué total se habla en una ficha: el de la bolsa o, vacía, el de 1 unidad. Con el empaque de regalo, si lo eligió. */
  base(precio: number | null): number | null { const t = this.bolsa.cierre()?.total || precio; return t ? t + this.regalo.monto() : null; }

  /** Monto del destino elegido; 0 = sin destino o ahí el envío se paga siempre. */
  readonly gratisDesde = computed(() => this.envio.costo()?.gratisDesde ?? 0);
  /** Lo que ya está en la bolsa llega con envío gratis. */
  readonly gratis = computed(() => envioGratis(this.envio.costo(), this.belleza.total()));
  /** Soles que faltan; 0 con la bolsa sin belleza, sin monto o si ya es gratis. */
  readonly faltan = computed(() => (this.belleza.vacia() || !this.gratisDesde() ? 0 : Math.max(0, this.gratisDesde() - this.belleza.total())));
  /** Para el aviso «Agregaste…»: su foto y, en belleza, cuánto falta para el envío gratis o que ya lo es. */
  detalleAviso(v: VistaProducto) {
    const valores = { destino: this.envio.destino(), falta: soles(this.faltan()) };
    const nota = !v.belleza ? '' : this.gratis() ? this.contenido.t('envio_gratis', '', valores) : this.faltan() ? this.contenido.t('envio_gratis_falta', '', valores) : '';
    return { foto: v.foto ?? v.imagen, nota: montosEnteros(nota) };
  }
  /**
   * «S/ 81 con envío»: 1 unidad puesta en el destino elegido, en todas las listas (interruptor `compararPrecio`). Con la bolsa ya en
   * envío gratis, eso. Un perfume por encargo no lleva: se separa y se paga aparte.
   */
  puesto(v: VistaProducto, precio: number | null): string {
    const d = this.envio.destino();
    if (!d || !precio || !this.contenido.palanca('compararPrecio') || !(v.belleza || v.estado === 'inmediata')) return '';
    if (v.belleza && this.gratis()) return this.contenido.t('comparar_tarjeta_gratis');
    const c = this.envio.costoDe(d, 1), total = this.envio.sumadoA(precio, c);
    return total && `${this.envio.aprox(c)}${this.contenido.t('comparar_tarjeta', '', { total, destino: d })}`;
  }
  /** De 0 a 100, para la barra. */
  readonly avancePct = computed(() => (this.gratisDesde() ? Math.min(100, Math.round((this.belleza.total() / this.gratisDesde()) * 100)) : 0));

  /**
   * Hasta 3 productos para llegar al monto, primero los de otro paso de la rutina y los de menor precio. `completan`: con
   * UNO solo de ellos ya es gratis (cuenta hecha con el precio que regiría). Si ninguno alcanza, los que más se acercan
   * a completar la rutina. No propone lo que pide cuidado en piel sensible: nadie preguntó por la piel aquí.
   */
  readonly sugeridos = computed<{ productos: VistaProducto[]; completan: boolean }>(() => {
    if (!this.faltan()) return { productos: [], completan: false };
    const lleva = this.belleza.renglones(), en = new Set(lleva.map((r) => r.producto.slug)), pasos = new Set(lleva.map((r) => r.producto.paso));
    const guardados = lleva.map((r): Renglon => [r.producto.slug, r.cantidad]);
    const posibles = this.catalogo.belleza().filter((v) => v.accion.tipo === 'agregar' && !en.has(v.belleza!.slug) && !v.belleza!.avisoSensible);
    const fichas = new Map([...lleva.map((r) => r.producto), ...posibles.map((v) => v.belleza!)].map((p) => [p.slug, p]));
    const llega = (v: VistaProducto) => calcularBolsa([...guardados, [v.belleza!.slug, 1]], (s) => fichas.get(s) ?? null).total >= this.gratisDesde();
    const orden = (a: VistaProducto, b: VistaProducto) => +pasos.has(a.belleza!.paso) - +pasos.has(b.belleza!.paso) || a.precio.valor! - b.precio.valor!;
    const completan = posibles.filter(llega).sort(orden);
    return { productos: (completan.length ? completan : posibles.sort(orden)).slice(0, 3), completan: completan.length > 0 };
  });
}
