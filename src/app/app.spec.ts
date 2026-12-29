import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';
import { ConsolidadoStateService } from './services/consolidado-state.service';

@Component({ template: '' })
class EmptyPage {}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        // El shell usa routerLink (cabecera, pie) y pide datos al backend: router + HTTP de prueba.
        provideRouter([
          { path: '', component: EmptyPage },
          { path: 'admin', component: EmptyPage },
          { path: 'categoria/perfumes', component: EmptyPage },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
    expect(app.title).toContain('Nurevia');
  });

  it('en la tienda muestra la cabecera y el pie', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(fixture.componentInstance.showChrome()).toBe(true);
    expect(compiled.querySelector('n-encabezado')).not.toBeNull();
    expect(compiled.querySelector('n-pie')).not.toBeNull();
  });

  it('ninguna ventana se abre sola, tampoco en perfumes con el consolidado abierto', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      sessionStorage.clear();
      const fixture = TestBed.createComponent(App);
      const ahora = Date.now();
      TestBed.inject(ConsolidadoStateService).state.set({
        id: 1, status: 'ABIERTO', title: 'Enero', description: null, startAtMs: null, endsAtMs: ahora + 9e6, serverNowMs: ahora, extended: false, imageMediaId: null, open: true,
      });
      TestBed.inject(ConsolidadoStateService).modalVisible.set(true);
      await TestBed.inject(Router).navigateByUrl('/categoria/perfumes');
      fixture.detectChanges();
      vi.advanceTimersByTime(5000);
      fixture.detectChanges();
      expect(document.querySelector('dialog[open], n-aviso-consolidado, n-aviso-promos')).toBeNull();
    } finally { vi.useRealTimers(); }
  });

  it('en el panel admin oculta la cabecera y el pie de la tienda', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/admin');
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(fixture.componentInstance.showChrome()).toBe(false);
    expect(compiled.querySelector('n-encabezado')).toBeNull();
    expect(compiled.querySelector('n-pie')).toBeNull();
  });
});
