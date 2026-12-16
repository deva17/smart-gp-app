import type { Routes } from '@angular/router';

import { adminAuthGuard, adminLoginGuard, underDevelopmentRouteGuard } from './core/admin-route.guards';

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
        canActivate: [underDevelopmentRouteGuard],
        data: { underDevelopmentLabel: 'डॅशबोर्ड' },
        loadComponent: () => import('./pages/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'cashbook',
        canActivate: [underDevelopmentRouteGuard],
        loadComponent: () => import('./pages/cashbook.page').then((m) => m.CashbookPage),
        data: { pageTitle: 'जमा-खर्च / रोजकीर्द', underDevelopmentLabel: 'जमा-खर्च / रोजकीर्द' },
      },
      {
        path: 'namuna-8',
        canActivate: [underDevelopmentRouteGuard],
        data: { underDevelopmentLabel: 'नमुना ८ कर' },
        loadComponent: () => import('./pages/namuna8.page').then((m) => m.Namuna8Page),
      },
      {
        path: 'funds',
        canActivate: [underDevelopmentRouteGuard],
        loadComponent: () => import('./pages/cashbook.page').then((m) => m.CashbookPage),
        data: { pageTitle: 'सर्व निधी कॅशबुक', allFunds: true, underDevelopmentLabel: 'सर्व निधी कॅशबुक' },
      },
      {
        path: 'website',
        loadComponent: () => import('./pages/website-manager.page').then((m) => m.WebsiteManagerPage),
      },
      {
        path: 'tour-reports',
        canActivate: [underDevelopmentRouteGuard],
        loadComponent: () => import('./pages/tour-annual-schedule.pages').then((m) => m.TourAnnualSchedulePage),
        data: { pageTitle: 'मासिक दौरा अहवाल', pageKind: 'tour', underDevelopmentLabel: 'मासिक दौरा अहवाल' },
      },
      {
        path: 'annual-reports',
        canActivate: [underDevelopmentRouteGuard],
        loadComponent: () => import('./pages/tour-annual-schedule.pages').then((m) => m.TourAnnualSchedulePage),
        data: { pageTitle: 'वार्षिक अहवाल', pageKind: 'annual', underDevelopmentLabel: 'वार्षिक अहवाल' },
      },
      {
        path: 'schedule',
        canActivate: [underDevelopmentRouteGuard],
        loadComponent: () => import('./pages/tour-annual-schedule.pages').then((m) => m.TourAnnualSchedulePage),
        data: {
          pageTitle: 'ग्रामपंचायत वेळापत्रक',
          pageKind: 'schedule',
          underDevelopmentLabel: 'वेळापत्रक',
        },
      },
      {
        path: 'resolutions',
        canActivate: [underDevelopmentRouteGuard],
        data: { underDevelopmentLabel: 'AI ठराव तयार करा' },
        loadComponent: () => import('./pages/ai-tharav.page').then((m) => m.AiTharavPage),
      },
      {
        path: 'percentage-reports',
        canActivate: [underDevelopmentRouteGuard],
        data: { underDevelopmentLabel: '५%, १०%, १५% खर्च अहवाल' },
        loadComponent: () => import('./pages/welfare-funds-report.page').then((m) => m.WelfareFundsReportPage),
      },
      {
        path: 'finance-commission',
        canActivate: [underDevelopmentRouteGuard],
        data: { underDevelopmentLabel: '१५ वा वित्त निधी अहवाल' },
        loadComponent: () => import('./pages/fifteenth-finance-report.page').then((m) => m.FifteenthFinanceReportPage),
      },
      {
        path: 'notifications',
        canActivate: [underDevelopmentRouteGuard],
        data: { underDevelopmentLabel: 'पुश नोटिफिकेशन' },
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
