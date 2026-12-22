import type { Routes } from '@angular/router';

import { adminAuthGuard, adminLoginGuard } from './core/admin-route.guards';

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
    canActivate: [adminLoginGuard],
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./login/forgot-password.page').then((m) => m.ForgotPasswordPage),
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./login/reset-password.page').then((m) => m.ResetPasswordPage),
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
  {
    path: 'admin',
    canActivate: [adminAuthGuard],
    canActivateChild: [adminAuthGuard],
    loadComponent: () => import('./admin/shell.page').then((m) => m.AdminShellPage),
    children: [
      {
        path: '',
        redirectTo: 'website',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'cashbook',
        loadComponent: () => import('./pages/cashbook.page').then((m) => m.CashbookPage),
        data: { pageTitle: 'जमा-खर्च / रोजकीर्द' },
      },
      {
        path: 'namuna-8',
        loadComponent: () => import('./pages/namuna8.page').then((m) => m.Namuna8Page),
      },
      {
        path: 'funds',
        loadComponent: () => import('./pages/cashbook.page').then((m) => m.CashbookPage),
        data: { pageTitle: 'सर्व निधी कॅशबुक', allFunds: true },
      },
      {
        path: 'website',
        loadComponent: () => import('./pages/website-manager.page').then((m) => m.WebsiteManagerPage),
      },
      {
        path: 'namuna-records',
        loadComponent: () => import('./pages/namuna-records.page').then((m) => m.NamunaRecordsPage),
      },
      {
        path: 'mspr',
        loadComponent: () => import('./pages/mspr.page').then((m) => m.MsprPage),
      },
      {
        path: 'tour-reports',
        loadComponent: () => import('./pages/tour-annual-schedule.pages').then((m) => m.TourAnnualSchedulePage),
        data: { pageTitle: 'मासिक दौरा अहवाल', pageKind: 'tour' },
      },
      {
        path: 'annual-reports',
        loadComponent: () => import('./pages/tour-annual-schedule.pages').then((m) => m.TourAnnualSchedulePage),
        data: { pageTitle: 'वार्षिक अहवाल', pageKind: 'annual' },
      },
      {
        path: 'schedule',
        loadComponent: () => import('./pages/tour-annual-schedule.pages').then((m) => m.TourAnnualSchedulePage),
        data: {
          pageTitle: 'ग्रामपंचायत वेळापत्रक',
          pageKind: 'schedule',
        },
      },
      {
        path: 'resolutions',
        loadComponent: () => import('./pages/ai-tharav.page').then((m) => m.AiTharavPage),
      },
      {
        path: 'percentage-reports',
        loadComponent: () => import('./pages/welfare-funds-report.page').then((m) => m.WelfareFundsReportPage),
      },
      {
        path: 'finance-commission',
        loadComponent: () => import('./pages/fifteenth-finance-report.page').then((m) => m.FifteenthFinanceReportPage),
      },
      {
        path: 'notifications',
        loadComponent: () => import('./pages/push-notifications.page').then((m) => m.PushNotificationsPage),
      },
      {
        path: 'tax-demand-report',
        loadComponent: () => import('./pages/tax-demand-report.page').then((m) => m.TaxDemandReportPage),
      },
      {
        path: 'profile',
        loadComponent: () => import('./pages/profile.page').then((m) => m.ProfilePage),
      },
      {
        path: 'site-content',
        loadComponent: () => import('./admin/admin.page').then((m) => m.AdminPage),
        data: { pageTitle: 'वेबसाइट सामग्री संपादन' },
      },
    ],
  },
];
