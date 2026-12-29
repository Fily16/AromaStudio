import { Component, Injector, runInInjectionContext, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { NEVER, of } from 'rxjs';
import { usarSeo } from '../ui/seo';
import { ContenidoService } from './contenido.service';
import { PaginaId } from './modelos';
import { montar } from './pruebas.ayuda';

@Component({ selector: 'n-prueba-seo', template: '' })
class PruebaComponent {}

describe('metadatos', () => {
  afterEach(() => TestBed.resetTestingModule());
  const titulo = (pagina: PaginaId, nombre: string, llega = true) => {
    TestBed.resetTestingModule();
    const { http } = montar({ productos: llega ? of([]) : NEVER });
    const f = TestBed.createComponent(PruebaComponent), n = signal(nombre);
    TestBed.inject(ContenidoService);
    if (llega) http.match(() => true).forEach((r) => r.flush(null, { status: 500, statusText: 'x' }));
    TestBed.inject(ContenidoService).estado.set(llega ? 'listo' : 'cargando');
    runInInjectionContext(f.componentRef.injector.get(Injector), () => usarSeo(pagina, () => n()));
    TestBed.tick();
    return TestBed.inject(Title).getTitle();
  };
  it('una dirección que no existe usa el título de «no encontrada»', () => {
    for (const p of ['categoria', 'ingrediente', 'marca', 'producto'] as const) {
      expect(titulo(p, ''), p).toBe('Página no encontrada | Nurevia');
      expect(titulo(p, 'Anua'), p).toMatch(/^Anua \| /);
    }
  });
  it('mientras carga no dice que no existe; las páginas fijas no cambian', () => {
    const inicio = titulo('inicio', '');
    expect(titulo('marca', '', false)).toBe(inicio);
    expect(titulo('ayuda', '', false)).toBe(titulo('ayuda', ''));
  });
});
