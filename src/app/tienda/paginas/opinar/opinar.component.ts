import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { timeout } from 'rxjs';
import { Order } from '../../../models/api.models';
import { ApiService } from '../../../services/api.service';
import { waLink } from '../../../shared/whatsapp.util';
import { ContenidoService } from '../../nucleo/contenido.service';
import { OpinionesService } from '../../nucleo/opiniones.service';
import { BotonComponent, EstrellasComponent, usarSeo } from '../../ui';

interface Opcion { id: string; texto: string; productSlug?: string; productId?: number }
const TIENDA: Opcion = { id: 'tienda', texto: 'La tienda y la atención' };
const NOTAS = ['Muy mala', 'Mala', 'Regular', 'Buena', 'Muy buena'];
const SIN_RED = 'No pudimos conectarnos. Lo que escribiste sigue aquí: vuelve a intentarlo.';

/** /opinar?codigo=AS-0012: quien compró busca su pedido con su celular y opina de un producto o de la tienda. */
@Component({
  selector: 'n-opinar',
  imports: [BotonComponent, EstrellasComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './opinar.component.html',
  styleUrls: ['../servicio-comun/hoja.css', './opinar.component.css'],
})
export class OpinarComponent {
  private api = inject(ApiService);
  private opiniones = inject(OpinionesService);
  private injector = inject(Injector);
  private host: HTMLElement = inject(ElementRef).nativeElement;

  protected readonly notas = NOTAS;
  protected readonly codigo = signal((inject(ActivatedRoute).snapshot.queryParamMap?.get('codigo') ?? '').trim().toUpperCase().slice(0, 20));
  protected readonly celular = signal('');
  protected readonly pedido = signal<Order | null>(null);
  protected readonly ocupado = signal(false);
  /** Con `campo`, va junto a ese campo; sin él, junto al botón. */
  protected readonly error = signal<{ texto: string; campo?: string } | null>(null);
  protected readonly preguntar = computed(() => waLink(`Hola, Nurevia. Quiero opinar de mi compra y no encuentro mi pedido ${this.codigo()}.`));

  /** La regla del servidor: pagado o, por encargo y sin pago al recibir, verificado. En los demás, «verificado» es solo que se aceptó. */
  protected readonly entregado = computed(() => { const p = this.pedido(); return p?.paymentStatus === 'PAGADO' || (p?.paymentStatus === 'VERIFICADO' && p.channel !== 'STOCK' && !p.payOnDelivery); });
  /** Lo que ya se envió desde aquí no se ofrece otra vez. */
  private readonly hechas = signal<string[]>([]);
  protected readonly gracias = signal(false);
  protected readonly opciones = computed<Opcion[]>(() => {
    const p = this.pedido();
    if (!p) return [];
    const suyas: Opcion[] = [
      ...(p.beautyItems ?? []).map((b) => ({ id: b.slug, texto: b.productName, productSlug: b.slug })),
      ...(p.items ?? []).filter((i) => i.product?.id).map((i) => ({ id: `${i.product.id}`, texto: `${i.product.brand} ${i.product.name}`, productId: i.product.id })),
      TIENDA,
    ];
    return suyas.filter((o, i) => suyas.findIndex((x) => x.id === o.id) === i && !this.hechas().includes(o.id));
  });
  protected readonly elegida = signal('');
  protected readonly estrellas = signal(0);
  protected readonly texto = signal('');
  protected readonly nombre = signal('');

  constructor() {
    usarSeo('mi-pedido');
    const contenido = inject(ContenidoService), titulo = inject(Title), meta = inject(Meta);
    effect(() => { contenido.tienda(); titulo.setTitle('Deja tu opinión | Nurevia'); meta.updateTag({ name: 'description', content: 'Cuenta cómo te fue con tu compra en Nurevia. Solo opina quien compró.' }); });
  }

  protected buscar(ev: Event) {
    ev.preventDefault();
    if (this.ocupado()) return;
    if (!this.codigo().trim()) return this.falla('Escribe el código de tu pedido.', 'orderCode');
    if (this.celular().replace(/\D/g, '').length < 9) return this.falla('Escribe el celular con el que compraste.', 'phone');
    this.ocupado.set(true); this.error.set(null);
    this.api.getOrderByCode(this.codigo().trim().toUpperCase(), this.celular()).pipe(timeout(60_000)).subscribe({
      next: (p) => {
        this.ocupado.set(false); this.hechas.set([]); this.pedido.set(p);
        const o = this.opciones(); this.elegida.set(o.length === 2 ? o[0].id : '');
        this.foco();
      },
      error: (e: unknown) => {
        this.ocupado.set(false);
        const r = e instanceof HttpErrorResponse ? e : null;
        this.falla(r?.status === 404 ? 'No encontramos un pedido con esos datos. Revisa el código y el celular.' : (r?.status === 400 || r?.status === 429) && r.error?.message ? r.error.message : SIN_RED);
      },
    });
  }

  protected enviar(ev: Event) {
    ev.preventDefault();
    if (this.ocupado()) return;
    const o = this.opciones().find((x) => x.id === this.elegida()), text = this.texto().replace(/\s+/g, ' ').trim();
    if (!o) return this.falla('Elige de qué quieres opinar.', 'productSlug');
    if (!this.estrellas()) return this.falla('Elige de 1 a 5 estrellas.', 'rating');
    if (text.length < 10) return this.falla('Cuéntanos un poco más: mínimo 10 letras.', 'text');
    this.ocupado.set(true); this.error.set(null);
    this.opiniones.enviar({
      orderCode: this.pedido()!.orderCode, phone: this.celular().replace(/\D/g, ''), rating: this.estrellas(), text,
      ...(this.nombre().trim() ? { displayName: this.nombre().trim() } : {}), ...(o.productSlug ? { productSlug: o.productSlug } : o.productId ? { productId: o.productId } : {}),
    }).subscribe({
      next: () => this.lista(o.id),
      error: (e: unknown) => {
        this.ocupado.set(false);
        const r = e instanceof HttpErrorResponse && e.error?.message ? e : null;
        if (!r) return this.falla(SIN_RED);
        const campo = r.error.field === 'productId' ? 'productSlug' : r.error.field;
        this.falla(r.error.message, ['rating', 'text', 'productSlug'].includes(campo) ? campo : undefined);
        // Ya opinó de esto: deja de ofrecerlo, pero conserva lo escrito por si era de otro producto.
        if (r.error.code === 'YA_OPINO') { this.hechas.update((l) => [...l, o.id]); this.elegida.set(''); }
      },
    });
  }
  private lista(id: string) {
    this.ocupado.set(false); this.hechas.update((l) => [...l, id]);
    this.elegida.set(''); this.estrellas.set(0); this.texto.set('');
    this.gracias.set(true); this.foco();
  }
  protected otra(id: string) { this.gracias.set(false); this.elegida.set(id); this.foco(); }
  protected otroPedido() { this.pedido.set(null); this.gracias.set(false); this.error.set(null); this.foco(); }

  private falla(texto: string, campo?: string) {
    this.error.set({ texto, campo });
    if (campo) this.host.querySelector<HTMLElement>(`[name="${campo}"]`)?.focus();
  }
  protected mal(campo: string) { const e = this.error(); return e?.campo === campo ? e.texto : ''; }
  private foco() { afterNextRender(() => { if (typeof scrollTo === 'function') scrollTo({ top: 0 }); this.host.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }); }, { injector: this.injector }); }
  protected valor(ev: Event) { return (ev.target as HTMLInputElement).value; }
}
