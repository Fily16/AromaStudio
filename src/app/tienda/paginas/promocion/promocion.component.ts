import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CartService } from '../../../services/cart.service';
import { Promotion } from '../../../models/api.models';
import { CatalogoService } from '../../nucleo/catalogo.service';
import { ContenidoService } from '../../nucleo/contenido.service';
import { PromocionStore } from '../../nucleo/ficha-perfume.store';
import { ImagenEditable, VistaProducto } from '../../nucleo/modelos';
import { imagenPromo } from '../../nucleo/perfumes';
import { plural, soles } from '../../nucleo/texto';
import { AvisosService, BarraCompraComponent, BotonComponent, DestinoComponent, EnvioCortoComponent, EnvioYPagoComponent, CompromisosComponent, ImagenComponent, MigasComponent, usarSeo } from '../../ui';
import { aLaVista } from '../a-la-vista';
import { fotosDePack } from '../catalogo/partes/packs.component';

/**
 * Lo que costarían los perfumes del pack comprados uno por uno HOY (solo entrega inmediata).
 * null si alguno no se vende suelto o si el pack no sale más barato: no se inventa un ahorro.
 */
export function ahorroDelPack(p: Promotion, buscar: (id: number) => VistaProducto | null): { suelto: number; ahorro: number } | null {
  let suelto = 0;
  if (!p.items.length) return null;
  for (const it of p.items) {
    const stock = it.productId != null ? buscar(it.productId)?.canales.find((c) => c.canal === 'STOCK' && c.disponible) : null;
    if (!stock) return null;
    suelto += stock.precio;
  }
  return suelto > p.pricePen ? { suelto, ahorro: suelto - p.pricePen } : null;
}

/** '2026-12-31' → '31 de diciembre'. */
export function fechaLarga(iso: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' }) : '';
}

/** Promoción de perfumes: qué trae el pack, cuánto cuesta y agregar. */
@Component({
  selector: 'n-promocion',
  imports: [BarraCompraComponent, BotonComponent, DestinoComponent, EnvioCortoComponent, EnvioYPagoComponent, CompromisosComponent, ImagenComponent, MigasComponent, RouterLink],
  providers: [PromocionStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './promocion.component.html',
  styleUrls: ['../ficha.css', './promocion.component.css'],
})
export class PromocionComponent {
  protected readonly s = inject(PromocionStore);
  protected readonly catalogo = inject(CatalogoService);
  private cart = inject(CartService);
  private avisos = inject(AvisosService);
  protected readonly textos = computed(() => this.contenido.seccion('promocion', 'compra').textos);
  private contenido = inject(ContenidoService);
  protected readonly soles = soles;
  protected readonly plural = plural;
  protected readonly migas = computed(() => [{ texto: 'Productos', ruta: '/catalogo' }, { texto: 'Perfumes', ruta: '/categoria/perfumes' }, { texto: this.s.promo()?.name ?? '' }]);

  protected readonly fotos = computed(() => { const p = this.s.promo(); return p ? fotosDePack(p, this.catalogo) : []; });
  /** Sin huecos: dos columnas para 2 o 4 perfumes, tres para el resto. */
  protected readonly columnas = computed(() => { const n = this.fotos().length; return n <= 1 ? 1 : n === 2 || n === 4 ? 2 : 3; });
  protected readonly portada = computed<ImagenEditable | null>(() => {
    const p = this.s.promo();
    const src = p ? imagenPromo(p) : null;
    return src ? { src, alt: p!.name, ancho: 900, alto: 900 } : null;
  });
  protected readonly ahorro = computed(() => { const p = this.s.promo(); return p ? ahorroDelPack(p, (id) => this.catalogo.perfumePorId(id)) : null; });
  protected readonly hasta = computed(() => fechaLarga(this.s.promo()?.validUntil ?? null));
  protected readonly enPedido = computed(() => this.cart.promoItems().find((x) => x.promo.id === this.s.promo()?.id)?.quantity ?? 0);

  private boton = viewChild<ElementRef<HTMLElement>>('comprar');
  protected readonly botonALaVista = aLaVista(this.boton);

  constructor() {
    usarSeo('promocion', () => this.s.promo()?.name ?? 'Promoción');
    inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe((p) => this.s.cargar(Number(p.get('id'))));
  }

  protected agregar() { this.avisos.mostrar(this.s.agregar(), { texto: 'Ver bolsa', ruta: '/cart' }); }
}
