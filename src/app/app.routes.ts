import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./host-landing/host-landing.page').then((m) => m.HostLandingPage),
    pathMatch: 'full',
  },
  {
    path: 'splash',
    loadComponent: () => import('./splash/splash.page').then((m) => m.SplashPage),
  },
  {
    path: 'login',
    loadComponent: () => import('./login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'role-selection',
    loadComponent: () => import('./role-selection/role-selection.page').then((m) => m.RoleSelectionPage),
  },
  {
    path: 'citizen-dashboard',
    loadComponent: () => import('./home/home.page').then((m) => m.CitizenDashboardPage),
  },
  {
    path: 'home',
    redirectTo: 'citizen-dashboard',
    pathMatch: 'full',
  },
];
