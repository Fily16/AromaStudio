import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./tienda/paginas/inicio/inicio.component').then(m => m.InicioComponent)
  },
  {
    path: 'catalogo',
    loadComponent: () => import('./tienda/paginas/catalogo/catalogo.component').then(m => m.CatalogoComponent)
  },
  {
    path: 'producto/:id',
    loadComponent: () => import('./tienda/paginas/perfume/perfume.component').then(m => m.PerfumeComponent)
  },
  {
    path: 'promocion/:id',
    loadComponent: () => import('./tienda/paginas/promocion/promocion.component').then(m => m.PromocionComponent)
  },
  {
    path: 'cart',
    loadComponent: () => import('./tienda/paginas/carrito/carrito.component').then(m => m.CarritoComponent)
  },
  {
    // El checkout ahora es una fase dentro del carrito (una sola vista animada).
    path: 'checkout',
    redirectTo: 'cart',
    pathMatch: 'full'
  },
  /* ── Tienda Nurevia (src/app/tienda) ── */
  { path: 'categoria/:slug', loadComponent: () => import('./tienda/paginas/categoria/categoria.component').then(m => m.CategoriaComponent) },
  { path: 'marca/:slug', loadComponent: () => import('./tienda/paginas/marca/marca.component').then(m => m.MarcaComponent) },
  { path: 'belleza/:slug', loadComponent: () => import('./tienda/paginas/producto-belleza/producto-belleza.component').then(m => m.ProductoBellezaComponent) },
  { path: 'rutinas', loadComponent: () => import('./tienda/paginas/rutinas/rutinas.component').then(m => m.RutinasComponent) },
  { path: 'rutina', redirectTo: '/rutinas', pathMatch: 'full' },
  { path: 'favoritos', loadComponent: () => import('./tienda/paginas/favoritos/favoritos.component').then(m => m.FavoritosComponent) },
  { path: 'mayorista', loadComponent: () => import('./tienda/paginas/mayorista/mayorista.component').then(m => m.MayoristaComponent) },
  { path: 'nosotros', loadComponent: () => import('./tienda/paginas/nosotros/nosotros.component').then(m => m.NosotrosComponent) },
  { path: 'ayuda', loadComponent: () => import('./tienda/paginas/ayuda/ayuda.component').then(m => m.AyudaComponent) },
  { path: 'mi-pedido', loadComponent: () => import('./tienda/paginas/mi-pedido/mi-pedido.component').then(m => m.MiPedidoComponent) },
  { path: 'opinar', loadComponent: () => import('./tienda/paginas/opinar/opinar.component').then(m => m.OpinarComponent) },
  { path: 'contacto', loadComponent: () => import('./tienda/paginas/contacto/contacto.component').then(m => m.ContactoComponent) },
  { path: 'libro-de-reclamaciones', loadComponent: () => import('./tienda/paginas/libro-reclamaciones/libro-reclamaciones.component').then(m => m.LibroReclamacionesComponent) },
  /* Páginas que ya no existen: los enlaces viejos llevan a la lista de productos. */
  ...['arma-tu-caja', 'texturas', 'ingredientes', 'marcas', 'comparar']
    .map((path) => ({ path, redirectTo: '/catalogo', pathMatch: 'full' as const })),
  {
    path: 'ingrediente/:slug',
    redirectTo: ({ params }) => inject(Router).createUrlTree(['/catalogo'], { queryParams: { ingrediente: params['slug'] } }),
  },
  {
    path: 'admin/login',
    loadComponent: () => import('./components/admin/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'admin',
    canActivate: [authGuard],
    loadComponent: () => import('./components/admin/shell/admin-shell.component').then(m => m.AdminShellComponent),
    children: [
      { path: '', loadComponent: () => import('./components/admin/orders/orders.component').then(m => m.OrdersComponent) },
      { path: 'productos', loadComponent: () => import('./components/admin/products/products.component').then(m => m.ProductsComponent) },
      { path: 'stock', loadComponent: () => import('./components/admin/stock-launch/stock-launch.component').then(m => m.StockLaunchComponent) },
      { path: 'importar', loadComponent: () => import('./components/admin/import/import.component').then(m => m.ImportComponent) },
      { path: 'revision', loadComponent: () => import('./components/admin/review/review.component').then(m => m.ReviewComponent) },
      { path: 'opiniones', loadComponent: () => import('./components/admin/reviews/buyer-reviews.component').then(m => m.BuyerReviewsComponent) },
      { path: 'nso', loadComponent: () => import('./components/admin/nso/nso.component').then(m => m.NsoComponent) },
      { path: 'compra', loadComponent: () => import('./components/admin/purchase-plan/purchase-plan.component').then(m => m.PurchasePlanComponent) },
      { path: 'ajustes', loadComponent: () => import('./components/admin/settings/settings.component').then(m => m.SettingsComponent) },
    ]
  },
  // Una ruta desconocida del panel vuelve al inicio, como siempre; en la tienda hay página propia.
  { matcher: (tramos) => (tramos[0]?.path === 'admin' ? { consumed: tramos } : null), redirectTo: '/' },
  { path: '**', loadComponent: () => import('./tienda/paginas/no-encontrada/no-encontrada.component').then(m => m.NoEncontradaComponent) }
];
