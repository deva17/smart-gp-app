import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonMenu,
  IonMenuButton,
  MenuController,
  IonRouterOutlet,
  IonSplitPane,
  IonTabBar,
  IonTabButton,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  analyticsOutline,
  calendarOutline,
  cashOutline,
  checkmarkCircleOutline,
  constructOutline,
  documentTextOutline,
  downloadOutline,
  homeOutline,
  layersOutline,
  logOutOutline,
  megaphoneOutline,
  peopleOutline,
  personCircleOutline,
  pieChartOutline,
  receiptOutline,
  settingsOutline,
  sparklesOutline,
  walletOutline,
} from 'ionicons/icons';

import { AuthService } from '../core/auth.service';
import { GpStoreService } from '../core/gp-store.service';
import { LogoutFlowService } from '../core/logout-flow.service';
import { UnderDevelopmentDialogService } from './under-development-dialog.service';
import { TenDayCashbookService } from '../services/ten-day-cashbook.service';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';

interface AdminNavItem {
  label: string;
  path: string;
  icon: string;
  featured?: boolean;
  inDevelopment?: boolean;
}

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  templateUrl: './shell.page.html',
  styleUrl: './shell.page.scss',
  imports: [
    RouterLink,
    RouterLinkActive,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonLabel,
    IonMenu,
    IonMenuButton,
    IonRouterOutlet,
    IonSplitPane,
    IonTabBar,
    IonTabButton,
    IonTitle,
    IonToolbar,
  ],
})
export class AdminShellPage {
  private readonly allNavItems: AdminNavItem[] = [
    { label: 'डॅशबोर्ड', path: '/admin/dashboard', icon: 'home-outline', inDevelopment: true },
    { label: 'जमा-खर्च / रोजकीर्द', path: '/admin/cashbook', icon: 'cash-outline', inDevelopment: true },
    { label: 'नमुना ८ कर', path: '/admin/namuna-8', icon: 'receipt-outline', inDevelopment: true },
    { label: 'सर्व निधी कॅशबुक', path: '/admin/funds', icon: 'wallet-outline', inDevelopment: true },
    { label: 'वेबसाइट व्यवस्थापन', path: '/admin/website', icon: 'settings-outline', featured: true },
    { label: 'मासिक दौरा अहवाल', path: '/admin/tour-reports', icon: 'analytics-outline', inDevelopment: true },
    { label: 'वार्षिक अहवाल', path: '/admin/annual-reports', icon: 'document-text-outline', inDevelopment: true },
    { label: 'वेळापत्रक', path: '/admin/schedule', icon: 'calendar-outline', inDevelopment: true },
    { label: 'AI ठराव तयार करा', path: '/admin/resolutions', icon: 'sparkles-outline', inDevelopment: true },
    {
      label: '५%, १०%, १५% खर्च अहवाल',
      path: '/admin/percentage-reports',
      icon: 'pie-chart-outline',
      inDevelopment: true,
    },
    { label: '१५ वा वित्त निधी अहवाल', path: '/admin/finance-commission', icon: 'layers-outline', inDevelopment: true },
    { label: 'पुश नोटिफिकेशन', path: '/admin/notifications', icon: 'megaphone-outline', inDevelopment: true },
    { label: 'प्रोफाईल', path: '/admin/profile', icon: 'people-outline' },
  ];
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  private readonly router = inject(Router);
  private readonly menuController = inject(MenuController);
  private readonly store = inject(GpStoreService);
  private readonly tenDayCashbook = inject(TenDayCashbookService);
  private readonly tenantContent = inject(TenantContentService);
  private readonly logoutFlow = inject(LogoutFlowService);
  private readonly underDevelopmentDialog = inject(UnderDevelopmentDialogService);
  private tenantsLoading = false;
  private lastRemoteRefreshKey = '';
  readonly auth = inject(AuthService);

  readonly notice = signal('');
  readonly allTenants = signal<TenantSummary[]>([]);
  readonly syncState = this.store.syncState;
  readonly scope = this.store.scope;
  readonly pendingCount = this.store.pendingCount;
  readonly availableTenants = computed(() => {
    if (this.auth.isSuperAdmin()) {
      return this.allTenants();
    }
    return this.auth.assignedTenants().map((tenant) => ({
      id: tenant.id,
      slug: tenant.slug,
      domain: tenant.domain,
      name: tenant.name,
      villageName: tenant.village_name,
    }));
  });
  readonly navItems = computed(() => this.allNavItems);
  readonly mobileTabs = computed(() => {
    return this.allNavItems.filter((item) => item.path === '/admin/website' || item.path === '/admin/profile');
  });
  readonly syncDescription = computed(() => {
    if (this.auth.accessError()) {
      return this.auth.accessError()!;
    }
    if (!this.auth.hasFullAdminAccess()) {
      return this.auth.hasTrustedCashbookRole()
        ? '१० दिवसांचे कॅशबुक Supabase मध्ये जतन होते'
        : 'कॅशबुक भूमिका अधिकृत assignment मधून मंजूर नाही';
    }
    if (!this.scope()) {
      return 'ग्रामपंचायत scope सेट केलेला नाही';
    }

    if (this.syncState() === 'syncing') {
      return 'नोंदी सिंक होत आहेत';
    }

    if (this.syncState() === 'error') {
      return this.store.syncError() ?? 'सिंक अयशस्वी';
    }

    return this.pendingCount() > 0 ? `${this.pendingCount()} नोंदी सिंक बाकी` : 'सर्व नोंदी सिंक आहेत';
  });

  constructor() {
    addIcons({
      alertCircleOutline,
      analyticsOutline,
      calendarOutline,
      cashOutline,
      checkmarkCircleOutline,
      constructOutline,
      documentTextOutline,
      downloadOutline,
      homeOutline,
      layersOutline,
      logOutOutline,
      megaphoneOutline,
      peopleOutline,
      personCircleOutline,
      pieChartOutline,
      receiptOutline,
      settingsOutline,
      sparklesOutline,
      walletOutline,
    });

    effect(() => {
      const isSuperAdmin = this.auth.isSuperAdmin();
      const assignedTenants = this.auth.assignedTenants();
      const tenants = isSuperAdmin ? this.allTenants() : assignedTenants.map((tenant) => ({ slug: tenant.slug }));
      if (isSuperAdmin && tenants.length === 0 && !this.tenantsLoading) {
        this.loadTenants();
        return;
      }

      const currentScope = this.scope();
      if (!tenants.length) {
        return;
      }
      if (tenants.some((tenant) => tenant.slug === currentScope?.subdomain)) {
        const refreshKey = `${this.auth.user()?.id ?? ''}:${currentScope?.subdomain ?? ''}`;
        if (refreshKey !== this.lastRemoteRefreshKey) {
          this.lastRemoteRefreshKey = refreshKey;
          void this.store.refreshFromRemote().catch((error: unknown) => this.notice.set(this.errorMessage(error)));
          void this.tenDayCashbook.load(new Date().toISOString().slice(0, 7));
        }
        return;
      }

      void this.activateTenant(tenants[0].slug, this.auth.user()?.id ?? '')
        .catch((error: unknown) => this.notice.set(this.errorMessage(error)));
    });
  }

  async changeTenant(event: Event): Promise<void> {
    const slug = (event.target as HTMLSelectElement).value;
    const tenant = this.availableTenants().find((item) => item.slug === slug);
    if (!tenant) {
      return;
    }

    this.notice.set('');
    try {
      await this.activateTenant(tenant.slug, this.auth.user()?.id ?? '');
    } catch (error) {
      this.notice.set(this.errorMessage(error));
    }
  }

  async syncNow(): Promise<void> {
    this.notice.set('');
    try {
      await this.store.syncNow();
      this.notice.set('सिंक पूर्ण झाले');
    } catch (error) {
      this.notice.set(error instanceof Error ? error.message : 'सिंक करताना अनपेक्षित त्रुटी आली');
    }
  }

  async logout(): Promise<void> {
    await this.logoutFlow.requestLogout();
  }

  closeMenuOnMobile(): void {
    if (this.browserWindow?.matchMedia('(max-width: 991px)').matches) {
      void this.menuController.close('admin-menu');
    }
  }

  async openUnderDevelopment(sectionName: string): Promise<void> {
    const shouldNavigate = await this.underDevelopmentDialog.show(sectionName);
    if (!shouldNavigate) {
      return;
    }

    this.notice.set('');
    if (!this.router.url.startsWith('/admin/website')) {
      try {
        const navigated = await this.router.navigateByUrl('/admin/website');
        if (!navigated) {
          this.notice.set('वेबसाइट व्यवस्थापन उघडता आले नाही.');
          return;
        }
      } catch (error) {
        this.notice.set(this.errorMessage(error));
        return;
      }
    }
    this.closeMenuOnMobile();
  }

  private loadTenants(): void {
    this.tenantsLoading = true;
    this.tenantContent.listTenants().subscribe({
      next: (tenants) => this.allTenants.set(tenants),
      error: (error: unknown) => {
        this.tenantsLoading = false;
        this.notice.set(this.errorMessage(error));
      },
      complete: () => (this.tenantsLoading = false),
    });
  }

  private async activateTenant(slug: string, userId: string): Promise<void> {
    this.lastRemoteRefreshKey = `${userId}:${slug}`;
    const scopeLoad = this.store.setScope({ gram_panchayat_id: slug, subdomain: slug });
    const cashbookLoad = this.tenDayCashbook.load(new Date().toISOString().slice(0, 7));
    await Promise.all([scopeLoad, cashbookLoad]);
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'ग्रामपंचायत माहिती लोड करता आली नाही.';
  }
}
