import { Component, inject, signal } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ApiService } from '../../../services/api.service';
import { NsoStateService } from '../../../services/nso-state.service';

/**
 * Shell del ERP admin: sidebar de navegación + topbar (consolidado activo, usuario, salir).
 * Las páginas admin se renderizan en el <router-outlet> como rutas hijas.
 */
@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="adm">
      <div class="adm-shell">
        @if (menuOpen()) { <div class="adm-scrim" (click)="menuOpen.set(false)"></div> }

        <aside class="adm-sidebar" [class.open]="menuOpen()">
          <div class="adm-brand">Nurevia <small>ERP</small></div>
          <nav class="adm-nav" (click)="menuOpen.set(false)">
            <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{exact:true}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
              Pedidos
            </a>
            <a routerLink="/admin/productos" routerLinkActive="active">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7"/></svg>
              Productos
            </a>
            <a routerLink="/admin/stock" routerLinkActive="active">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16v13H4zM4 7l2-3h12l2 3M9 12h6"/></svg>
              Stock de tienda
            </a>
            <a routerLink="/admin/importar" routerLinkActive="active">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/></svg>
              Importar Excel
            </a>
            <a routerLink="/admin/revision" routerLinkActive="active">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 11l3 3 8-8M20 12v6a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9"/></svg>
              Revisión
              @if (pendingReviews() > 0) {
                <span class="adm-nav-badge">{{ pendingReviews() }}</span>
              }
            </a>
            <a routerLink="/admin/opiniones" routerLinkActive="active">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5h16v11H9l-5 4z"/></svg>
              Opiniones
              @if (pendingOpinions() > 0) {
                <span class="adm-nav-badge">{{ pendingOpinions() }}</span>
              }
            </a>
            <a routerLink="/admin/nso" routerLinkActive="active" title="Notificación Sanitaria: qué perfumes se pueden vender e importar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg>
              NSO
              @if (nso.pendingCount() > 0) {
                <span class="adm-nav-badge">{{ nso.pendingCount() }}</span>
              }
            </a>
            <a routerLink="/admin/compra" routerLinkActive="active">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><path d="M3 4h2l2.5 12h11L21 8H6"/></svg>
              Plan de compra
            </a>
            <div class="adm-nav-spacer"></div>
            <a routerLink="/admin/ajustes" routerLinkActive="active">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 00-1.7-1L14.5 2h-4l-.4 2.6a7 7 0 00-1.7 1l-2.3-1-2 3.4 2 1.5a7 7 0 000 2l-2 1.5 2 3.4 2.3-1a7 7 0 001.7 1l.4 2.6h4l.4-2.6a7 7 0 001.7-1l2.3 1 2-3.4-2-1.5a7 7 0 00.1-1z"/></svg>
              Ajustes
            </a>
          </nav>
        </aside>

        <div class="adm-main">
          <header class="adm-topbar">
            <button class="adm-btn ghost sm adm-burger" (click)="menuOpen.set(true)" aria-label="Menú">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
            </button>
            <h1>Panel</h1>
            <div class="spacer"></div>
            @if (consolidado(); as c) {
              <span class="adm-chip"><span class="largo">Consolidado</span> #{{ c }} · activo</span>
            }
            <div class="adm-user">
              <span><b>{{ auth.name() || 'Admin' }}</b></span>
              <button class="adm-btn sm" (click)="logout()">Salir</button>
            </div>
          </header>
          <main class="adm-content">
            <router-outlet />
          </main>
        </div>
      </div>
    </div>
  `,
  // En el celular todo entra en una línea y «Salir» no se sale de la pantalla.
  styles: `
    .adm-chip { white-space: nowrap; }
    .adm-user { min-width: 0; }
    .adm-user span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .adm-user .adm-btn { flex: none; }
    @media (max-width: 640px) {
      .adm-topbar { gap: 8px; }
      .adm-topbar .largo { display: none; }
    }
  `
})
export class AdminShellComponent {
  auth = inject(AuthService);
  private api = inject(ApiService);
  private router = inject(Router);
  nso = inject(NsoStateService);

  menuOpen = signal(false);
  consolidado = signal<number | null>(null);
  pendingReviews = signal(0);
  /** Opiniones de compradores por publicar. */
  pendingOpinions = signal(0);

  constructor() {
    this.api.getActiveConsolidado().subscribe({
      next: (c) => this.consolidado.set(c?.id ?? null),
      error: () => {}
    });
    // Badge de la cola de revisión (posibles duplicados esperando decisión)
    this.api.getPendingReviewCount().subscribe({
      next: (r) => this.pendingReviews.set(r?.pending ?? 0),
      error: () => {}
    });
    this.api.getPendingBuyerReviews().subscribe({
      next: (r) => this.pendingOpinions.set(r?.pending ?? 0),
      error: () => {}
    });
    // Badge NSO: perfumes con un NSO parecido esperando que la dueña confirme
    this.nso.refreshCount();
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/admin/login']);
  }
}
