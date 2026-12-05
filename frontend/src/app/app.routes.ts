import { Routes } from '@angular/router';
import { loginGuard } from './core/guards/login.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [loginGuard],
    loadComponent: () => import('./components/login/login').then(m => m.Login)
  },
  {
    path: 'registro',
    canActivate: [loginGuard],
    loadComponent: () => import('./components/register/register').then(m => m.Register)
  },
  {
    path: 'dashboard',
    loadChildren: () => import('./dashboard.routes').then(m => m.dashboardRoutes)
  },
  {
    path: 'acceso-denegado',
    loadComponent: () =>
      import('./components/access-denied/access-denied').then(m => m.AccessDenied)
  },
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: '**',
    loadComponent: () => import('./components/not-found/not-found').then(m => m.NotFound)
  }
];
