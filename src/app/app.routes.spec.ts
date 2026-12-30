import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';

@Component({ template: '' })
class Vacia {}

/** Las mismas rutas, sin cargar las páginas: solo importa a dónde se llega. */
const sinPaginas = routes.map((r) => (r.loadComponent ? { ...r, loadComponent: undefined, children: undefined, canActivate: undefined, component: Vacia } : r));

describe('direcciones que ya no existen', () => {
  it.each([
    ['/arma-tu-caja', '/catalogo'], ['/rutina', '/catalogo'], ['/texturas', '/catalogo'], ['/ingredientes', '/catalogo'],
    ['/marcas', '/catalogo'], ['/comparar', '/catalogo'], ['/ingrediente/centella-asiatica', '/catalogo?ingrediente=centella-asiatica'],
    ['/checkout', '/cart'], ['/admin/no-existe', '/'],
  ])('%s lleva a %s', async (vieja, nueva) => {
    TestBed.configureTestingModule({ providers: [provideRouter(sinPaginas.filter((r) => r.path !== 'admin'))] });
    await (await RouterTestingHarness.create()).navigateByUrl(vieja);
    expect(TestBed.inject(Router).url).toBe(nueva);
  });
  it('las que siguen se quedan donde están', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(sinPaginas)] });
    const h = await RouterTestingHarness.create();
    for (const u of ['/', '/catalogo', '/categoria/serums', '/marca/anua', '/belleza/x', '/producto/1', '/promocion/1', '/cart', '/mayorista', '/favoritos', '/ayuda', '/mi-pedido', '/contacto', '/nosotros', '/libro-de-reclamaciones']) {
      await h.navigateByUrl(u);
      expect(TestBed.inject(Router).url).toBe(u);
    }
  });
});
