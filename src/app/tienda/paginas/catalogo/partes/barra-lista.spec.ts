import { TestBed } from '@angular/core/testing';
import { ListadoCatalogo } from '../../../nucleo/catalogo.service';
import { montar } from '../../../nucleo/pruebas.ayuda';
import { BarraListaComponent } from './barra-lista.component';

describe('«Menor precio» en celular', () => {
  it('ordena con un toque y otro toque vuelve a los destacados', () => {
    vi.stubGlobal('scrollTo', () => {});
    montar({ providers: [ListadoCatalogo] });
    const f = TestBed.createComponent(BarraListaComponent), l = TestBed.inject(ListadoCatalogo); f.detectChanges();
    const b = [...(f.nativeElement as HTMLElement).querySelectorAll('button')].find((x) => x.textContent!.trim() === 'Menor precio')!;
    const ver = () => { f.detectChanges(); return [l.filtros().orden, b.getAttribute('aria-pressed')]; };
    expect(ver()).toEqual(['relevancia', 'false']);
    b.click(); expect(ver()).toEqual(['precio-asc', 'true']);
    b.click(); expect(ver()).toEqual(['relevancia', 'false']);
    vi.unstubAllGlobals();
  });
});
