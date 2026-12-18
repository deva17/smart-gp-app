import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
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
import { filter } from 'rxjs';

import type { TranslationKey } from '../i18n/translations';
import { AuthService } from '../core/auth.service';
import { GpStoreService } from '../core/gp-store.service';
import { LogoutFlowService } from '../core/logout-flow.service';
import { LanguageService } from '../services/language.service';
import { TenDayCashbookService } from '../services/ten-day-cashbook.service';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';

import { UnderDevelopmentDialogService } from './under-development-dialog.service';

interface AdminNavItem {
  labelKey: TranslationKey;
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
    { labelKey: 'dashboard', path: '/admin/dashboard', icon: 'home-outline', inDevelopment: true },
    { labelKey: 'cashbook', path: '/admin/cashbook', icon: 'cash-outline', inDevelopment: true },
    { labelKey: 'namuna8', path: '/admin/namuna-8', icon: 'receipt-outline', inDevelopment: true },
    { labelKey: 'allFundsCashbook', path: '/admin/funds', icon: 'wallet-outline', inDevelopment: true },
    { labelKey: 'websiteManagement', path: '/admin/website', icon: 'settings-outline', featured: true },
    { labelKey: 'monthlyTourReport', path: '/admin/tour-reports', icon: 'analytics-outline', inDevelopment: true },
    { labelKey: 'annualReport', path: '/admin/annual-reports', icon: 'document-text-outline', inDevelopment: true },
    { labelKey: 'schedule', path: '/admin/schedule', icon: 'calendar-outline', inDevelopment: true },
    { labelKey: 'aiResolution', path: '/admin/resolutions', icon: 'sparkles-outline', inDevelopment: true },
    {
      labelKey: 'welfareFundReport',
      path: '/admin/percentage-reports',
      icon: 'pie-chart-outline',
      inDevelopment: true,
    },
    {
      labelKey: 'financeCommissionReport',
      path: '/admin/finance-commission',
      icon: 'layers-outline',
      inDevelopment: true,
    },
    { labelKey: 'pushNotifications', path: '/admin/notifications', icon: 'megaphone-outline', inDevelopment: true },
    { labelKey: 'adminProfile', path: '/admin/profile', icon: 'people-outline' },
  ];
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly menuController = inject(MenuController);
  private readonly store = inject(GpStoreService);
  private readonly tenDayCashbook = inject(TenDayCashbookService);
  private readonly tenantContent = inject(TenantContentService);
  private readonly logoutFlow = inject(LogoutFlowService);
  readonly language = inject(LanguageService);
  readonly underDevelopmentDialog = inject(UnderDevelopmentDialogService);
  private tenantsLoading = false;
  private lastRemoteRefreshKey = '';
  private lastDevelopmentPath = '';
  private isShowingDevelopmentNotice = false;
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
  readonly publicPreviewUrl = computed(() => {
    const slug = this.scope()?.subdomain;
    if (!slug) return '';

    const tenant = this.availableTenants().find((item) => item.slug === slug);
    const domain = tenant?.domain?.trim().toLowerCase();
    const hostname = !domain || domain === 'smartgpo.in' || domain === slug ? `${slug}.smartgpo.in` : domain;
    return `https://${hostname}`;
  });
  readonly navItems = computed(() => this.allNavItems);
  readonly mobileTabs = computed(() => {
    return this.allNavItems.filter((item) => item.path === '/admin/website' || item.path === '/admin/profile');
  });
  readonly syncDescription = computed(() => {
    if (this.auth.accessError()) {
      return this.safeErrorMessage(this.auth.accessError()!);
    }
    if (!this.auth.hasFullAdminAccess()) {
      return this.auth.hasTrustedCashbookRole()
        ? this.language.translate('cashbookSavedToSupabase')
        : this.language.translate('cashbookRoleNotApproved');
    }
    if (!this.scope()) {
      return this.language.translate('panchayatScopeMissing');
    }

    if (this.syncState() === 'syncing') {
      return this.language.translate('syncingRecords');
    }

    if (this.syncState() === 'error') {
      return this.safeErrorMessage(this.store.syncError() ?? this.language.translate('syncFailed'));
    }

    return this.pendingCount() > 0
      ? this.language.translate('recordsWaitingToSync', { count: `${this.pendingCount()}` })
      : this.language.translate('allRecordsSynced');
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

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => this.handleNavigationEnd(event.urlAfterRedirects));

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

      void this.activateTenant(tenants[0].slug, this.auth.user()?.id ?? '').catch((error: unknown) =>
        this.notice.set(this.errorMessage(error)),
      );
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
      this.notice.set(this.language.translate('syncCompleted'));
    } catch (error) {
      this.notice.set(this.errorMessage(error));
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

  dismissUnderDevelopment(): void {
    this.underDevelopmentDialog.dismiss();
  }

  goToWebsiteManagement(): void {
    this.underDevelopmentDialog.dismiss(true);
  }

  private handleNavigationEnd(url: string): void {
    const path = url.split(/[?#]/, 1)[0];
    const section = this.allNavItems.find((item) => item.inDevelopment && item.path === path);
    if (!section) {
      this.lastDevelopmentPath = '';
      return;
    }
    if (path === this.lastDevelopmentPath || this.isShowingDevelopmentNotice) {
      return;
    }

    this.lastDevelopmentPath = path;
    this.isShowingDevelopmentNotice = true;
    void this.showUnderDevelopmentNotice();
  }

  private async showUnderDevelopmentNotice(): Promise<void> {
    try {
      if (!(await this.underDevelopmentDialog.show())) {
        return;
      }

      this.notice.set('');
      const navigated = await this.router.navigateByUrl('/admin/website');
      if (!navigated) {
        this.notice.set(this.language.translate('cantOpenWebsiteManagement'));
        return;
      }
      this.closeMenuOnMobile();
    } catch (error) {
      this.notice.set(this.errorMessage(error));
    } finally {
      this.isShowingDevelopmentNotice = false;
    }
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
    const message = error instanceof Error ? error.message : this.language.translate('siteLoadError');
    return this.safeErrorMessage(message);
  }

  private safeErrorMessage(message: string): string {
    return /\b42703\b|column .* does not exist/i.test(message)
      ? this.language.translate('databaseSchemaUpdateRequired')
      : message;
  }
}
