import { TestBed } from '@angular/core/testing';
import { FavoritosService } from '../../nucleo/favoritos.service';
import { of } from 'rxjs';
import { CartService } from '../../../services/cart.service';
import { BolsaService } from '../../nucleo/bolsa.service';
import { montar, perfume } from '../../nucleo/pruebas.ayuda';
import { FavoritosComponent } from './favoritos.component';

describe('Guardados: llevarse la lista', () => {
  it('abre el WhatsApp de la persona, sin número, con nombre, precio y enlace de cada uno', () => {
    montar();
    const s = TestBed.inject(FavoritosService); s.vaciar(); s.alternar('belleza:tocobo-cica-cooling-sun-stick'); s.alternar('belleza:skin1004-poremizing-deep-cleansing-foam');
    const f = TestBed.createComponent(FavoritosComponent); f.detectChanges();
    const href = (f.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('a[href*="wa.me"]')!.href;
    expect(href.startsWith('https://wa.me/?text=')).toBe(true);
    const texto = decodeURIComponent(href.split('text=')[1]);
    expect(texto).toMatch(/^\*Mi lista de Nurevia\*\n\n- Limpiador en espuma, SKIN1004 .+ \(125 ml\): S\/ 83\nhttps?:\/\/\S+\/belleza\/skin1004-poremizing-deep-cleansing-foam\n\n- Protector solar en barra, Tocobo .+: S\/ 64\n/);
    expect(texto).toMatch(/Precios de 1 unidad al \d+\/\d+\/\d{4}, sin envío\.$/);
    expect(s.volvio()).toBe(0);
    s.vaciar();
  });
});

describe('Guardados vacíos', () => {
  it('muestra 4 productos para empezar', () => {
    montar(); TestBed.inject(FavoritosService).vaciar();
    const f = TestBed.createComponent(FavoritosComponent); f.detectChanges();
    expect(f.nativeElement.querySelectorAll('n-primeros n-tarjeta').length).toBe(4);
  });
});

describe('Guardados: perfumes', () => {
  const FOAM = 'belleza:skin1004-poremizing-deep-cleansing-foam';
  /** 1 y 3, en stock; 2, solo por encargo. */
  const abrir = (claves: string[], preparar: (c: CartService) => void = () => {}, abierto = true) => {
    montar({ productos: of([perfume(1), perfume(2, { stockPricePen: null }), perfume(3)]), stock: { 1: 5, 3: 5 }, abierto });
    const s = TestBed.inject(FavoritosService), cart = TestBed.inject(CartService); s.vaciar(); [...claves].reverse().forEach((c) => s.alternar(c)); preparar(cart);
    const f = TestBed.createComponent(FavoritosComponent), el: HTMLElement = f.nativeElement; f.detectChanges();
    const boton = () => [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('Agregar todos'));
    return { cart, boton, bolsa: TestBed.inject(BolsaService), toca: () => { boton()!.click(); f.detectChanges(); return el.querySelector('[role=status]')!.textContent!.trim(); }, lista: () => decodeURIComponent(el.querySelector<HTMLAnchorElement>('a[href*="wa.me"]')!.href) };
  };
  afterEach(() => { TestBed.inject(FavoritosService).vaciar(); TestBed.resetTestingModule(); });

  it('«Agregar todos» lleva también los de stock, y dice cuál no y por qué', () => {
    const a = abrir(['perfume:2', FOAM, 'perfume:1', 'perfume:3']);
    expect(a.toca()).toBe('No se agregaron: Perfume 2 (por encargo: va en un pedido aparte, tu bolsa lleva perfumes en stock).');
    expect([a.bolsa.belleza.unidades(), a.cart.catalogType(), a.cart.cartItems().map((i) => i.product.id)]).toEqual([1, 'STOCK', [1, 3]]);
    expect(a.boton()).toBeUndefined();
  });
  it('sin perfumes en stock, el de encargo dice su mínimo; si todo entra, no dice nada', () => {
    expect(abrir(['perfume:2', FOAM]).toca()).toBe('No se agregaron: Perfume 2 (por encargo, desde 3 unidades: pídelo desde su página).'); TestBed.resetTestingModule();
    expect(abrir(['perfume:1', FOAM]).toca()).toBe(''); TestBed.resetTestingModule();
    expect(abrir(['perfume:2', FOAM], undefined, false).toca()).toBe('No se agregaron: Perfume 2 (por encargo, y el encargo está cerrado).');
  });
  it('con un pedido por encargo en la bolsa entra el de encargo y no el de stock', () => {
    const a = abrir(['perfume:2', 'perfume:1'], (c) => c.addItem(perfume(3), 3, 'CONSOLIDADO', 90));
    expect(a.toca()).toBe('No se agregaron: Perfume 1 (en stock: va en un pedido aparte, tu bolsa lleva perfumes por encargo).');
    expect(a.cart.cartItems().map((i) => [i.product.id, i.quantity])).toEqual([[3, 3], [2, 1]]);
  });
  it('la lista para WhatsApp no pasa el precio por encargo como de 1 unidad', () => {
    const t = abrir(['perfume:2', 'perfume:1']).lista().replace(/\u00a0/g, ' ');
    expect(t).toMatch(/Perfume 2 \(100 ml\): S\/ 90, desde 3 unidades, por encargo\n/); expect(t).toMatch(/Perfume 1 \(100 ml\): S\/ 105\n/);
    expect([t.includes('Precios por unidad al '), t.includes('Precios de 1 unidad')]).toEqual([true, false]);
  });
});
