import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners, provideEnvironmentInitializer } from '@angular/core';
import { provideRouter, withViewTransitions } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { alCambiarPagina } from './tienda/movimiento/transicion';
import { iniciarCamino } from './tienda/nucleo/camino';
import { sessionExpiredInterceptor } from './services/session-expired.interceptor';

/**
 * Solo en desarrollo: al encadenar navegaciones o cambiar filtros la transición anterior se omite a propósito, y Angular
 * lo escribe como error. Se calla únicamente ese aviso; en producción Angular ya no lo escribe.
 */
function callarTransicionOmitida(): void {
  if (!isDevMode()) return;
  const original = console.error;
  console.error = (...datos: unknown[]) => {
    const e = datos[0];
    if (e instanceof DOMException && e.name === 'AbortError' && e.message.startsWith('Transition was skipped')) return;
    original.apply(console, datos);
  };
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideEnvironmentInitializer(callarTransicionOmitida),
    provideEnvironmentInitializer(iniciarCamino),
    // Transición entre páginas de la tienda (el panel la salta)
    provideRouter(routes, withViewTransitions({ skipInitialTransition: true, onViewTransitionCreated: alCambiarPagina })),
    // Sesión admin vencida (401/403 en peticiones con token) → login con aviso
    provideHttpClient(withInterceptors([sessionExpiredInterceptor]))
  ]
};
