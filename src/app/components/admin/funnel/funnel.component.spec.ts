import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { FunnelCount } from '../../../models/api.models';
import { ApiService } from '../../../services/api.service';
import { FunnelComponent } from './funnel.component';

const c = (date: string, step: FunnelCount['step'], device: FunnelCount['device'], total: number): FunnelCount => ({ date, step, device, total });

describe('Panel: visitas y compras', () => {
  const montar = (getFunnel: (d: number) => unknown) => {
    TestBed.configureTestingModule({ imports: [FunnelComponent], providers: [{ provide: ApiService, useValue: { getFunnel } }] });
    const f = TestBed.createComponent(FunnelComponent);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    return { f, el, filas: () => [...el.querySelectorAll('tbody tr')].map((r) => [...r.children].map((x) => x.textContent!.trim()).join(' | ')) };
  };

  it('suma los días y saca el porcentaje sobre las visitas', () => {
    const { filas } = montar(() => of([
      c('2026-12-30', 'visita', 'celular', 150), c('2026-12-29', 'visita', 'celular', 30), c('2026-12-30', 'visita', 'pc', 20),
      c('2026-12-30', 'bolsa', 'celular', 25), c('2026-12-30', 'pedido', 'celular', 3),
    ]));
    expect(filas()).toEqual([
      'Entraron a la página | 180 | 20 | 200 | 100', 'Vieron un producto | 0 | 0 | 0 | 0', 'Tuvieron algo en la bolsa | 25 | 0 | 25 | 12.5',
      'Pasaron a poner sus datos | 0 | 0 | 0 | 0', 'Hicieron su pedido | 3 | 0 | 3 | 1.5', 'Abrieron WhatsApp | 0 | 0 | 0 | 0',
    ]);
  });

  it('vacío, falla y respuesta atrasada', () => {
    const lenta = new Subject<FunnelCount[]>();
    const { f, el, filas } = montar((d) => (d === 30 ? lenta : d === 7 ? throwError(() => 0) : of([])));
    expect(el.textContent).toContain('Cargando');
    f.componentInstance.load(7); f.detectChanges();
    expect(el.textContent).toContain('No se pudo cargar');
    f.componentInstance.load(90); lenta.next([c('2026-12-30', 'visita', 'pc', 9)]); f.detectChanges();
    expect(el.textContent).toContain('Aún no hay visitas');
    expect(filas()).toEqual([]);
  });
});
