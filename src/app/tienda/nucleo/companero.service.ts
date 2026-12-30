import { Injectable, computed, inject, signal } from '@angular/core';
import { BolsaBellezaService } from './bolsa-belleza.service';
import { BolsaService } from './bolsa.service';
import { CatalogoService } from './catalogo.service';
import { CondicionesService } from './condiciones.service';
import { ContenidoService } from './contenido.service';
import { calcularBolsa } from './cuenta-bolsa';
import { EnvioService } from './envio.service';
import { VistaProducto } from './modelos';
import { PielService } from './piel.service';
import { RutinasService, motivoIncompatible } from './rutinas';
import { montosEnteros, soles } from './texto';

/** «Protector solar en barra» → «el protector solar en barra»; «Crema hidratante» → «la crema hidratante». */
export const conArticulo = (tipo: string): string => `${/^(crema|mascarilla|espuma|ampolla|leche|loción|barra)\b/i.test(tipo) ? 'la' : 'el'} ${tipo[0].toLowerCase()}${tipo.slice(1)}`;

/**
 * Bolsa con UNA sola unidad: el único producto que conviene sumar. Primero, uno de su rutina con el que el envío sale gratis;
 * si no lo hay, otro que lo logra; si ninguno, el de su rutina. Se ofrece una vez: al agregarlo o decir que no, no vuelve.
 */
@Injectable({ providedIn: 'root' })
export class CompaneroService {
  private bolsa = inject(BolsaService);
  private belleza = inject(BolsaBellezaService);
  private catalogo = inject(CatalogoService);
  private condiciones = inject(CondicionesService);
  private contenido = inject(ContenidoService);
  private envio = inject(EnvioService);
  private piel = inject(PielService);
  private rutinas = inject(RutinasService);

  /** Ya respondió: tampoco se le ofrecen otros en su lugar. */
  readonly respondido = signal(false);
  cerrar(): void { this.respondido.set(true); }

  readonly oferta = computed<{ v: VistaProducto; titulo: string; nota: string } | null>(() => {
    const lleva = this.belleza.renglones();
    if (this.respondido() || lleva.length !== 1 || this.bolsa.unidades() !== 1) return null;
    const suyo = lleva[0].producto, rutina = this.rutinas.deProducto(suyo.slug, this.piel.piel());
    const sirve = (v: VistaProducto) => v.belleza!.slug !== suyo.slug && v.accion.tipo === 'agregar' && v.accion.habilitada && !v.belleza!.avisoSensible && !motivoIncompatible([suyo, v.belleza!], '');
    const deRutina = (rutina?.piezas ?? []).filter((x) => sirve(x.v)).sort((a, b) => a.v.precio.valor! - b.v.precio.valor!);
    const meta = this.condiciones.faltan() ? this.condiciones.gratisDesde() : 0;
    const llega = (v: VistaProducto) => meta > 0 && calcularBolsa([[suyo.slug, 1], [v.belleza!.slug, 1]], (s) => (s === suyo.slug ? suyo : v.belleza!)).total >= meta;

    const gana = deRutina.find((x) => llega(x.v)), otro = gana ? null : this.condiciones.sugeridos().completan ? this.condiciones.sugeridos().productos.find((v) => sirve(v) && llega(v)) : null;
    const v = gana?.v ?? otro ?? deRutina[0]?.v;
    if (!v) return null;
    const producto = conArticulo(v.tipoProducto), costo = this.envio.costo(), t = (c: string, x: Record<string, string>) => montosEnteros(this.contenido.t(c, '', x));
    const titulo = gana || otro ? t('companero_gratis', { producto, monto: costo?.clase === 'exacto' ? ` de ${soles(costo.desde)}` : '' })
      : this.envio.aProvincia() && costo?.clase === 'exacto' ? t('companero_provincia', { producto, monto: soles(costo.desde) }) : t('companero', { producto });
    return { v, titulo, nota: deRutina.find((x) => x.v === v)?.uso ?? '' };
  });
}
