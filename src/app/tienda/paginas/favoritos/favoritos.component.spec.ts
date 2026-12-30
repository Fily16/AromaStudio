import { TestBed } from '@angular/core/testing';
import { FavoritosService } from '../../nucleo/favoritos.service';
import { montar } from '../../nucleo/pruebas.ayuda';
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
