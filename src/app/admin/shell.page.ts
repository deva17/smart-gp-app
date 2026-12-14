import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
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
import { TenantContentService } from '../services/tenant-content.service';

interface AdminNavItem {
  label: string;
  path: string;
  icon: string;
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
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  private readonly menuController = inject(MenuController);
  private readonly store = inject(GpStoreService);
  private readonly tenantContent = inject(TenantContentService);
  private readonly logoutFlow = inject(LogoutFlowService);
  readonly auth = inject(AuthService);

  readonly notice = signal('');
  readonly syncState = this.store.syncState;
  readonly scope = this.store.scope;
  readonly pendingCount = this.store.pendingCount;
  readonly syncDescription = computed(() => {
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

  readonly navItems: AdminNavItem[] = [
    { label: 'डॅशबोर्ड', path: '/admin/dashboard', icon: 'home-outline' },
    { label: 'जमा-खर्च / रोजकीर्द', path: '/admin/cashbook', icon: 'cash-outline' },
    { label: 'नमुना ८ कर', path: '/admin/namuna-8', icon: 'receipt-outline' },
    { label: 'सर्व निधी कॅशबुक', path: '/admin/funds', icon: 'wallet-outline' },
    { label: 'वेबसाइट व्यवस्थापन', path: '/admin/website', icon: 'settings-outline' },
    { label: 'मासिक दौरा अहवाल', path: '/admin/tour-reports', icon: 'analytics-outline' },
    { label: 'वार्षिक अहवाल', path: '/admin/annual-reports', icon: 'document-text-outline' },
    { label: 'वेळापत्रक', path: '/admin/schedule', icon: 'calendar-outline' },
    { label: 'AI ठराव तयार करा', path: '/admin/resolutions', icon: 'sparkles-outline' },
    { label: '५%, १०%, १५% खर्च अहवाल', path: '/admin/percentage-reports', icon: 'pie-chart-outline' },
    { label: '१५ वा वित्त निधी अहवाल', path: '/admin/finance-commission', icon: 'layers-outline' },
    { label: 'पुश नोटिफिकेशन', path: '/admin/notifications', icon: 'megaphone-outline' },
    { label: 'प्रोफाईल', path: '/admin/profile', icon: 'people-outline' },
  ];

  readonly mobileTabs = [this.navItems[0], this.navItems[1], this.navItems[2], this.navItems[4], this.navItems[12]];

  constructor() {
    addIcons({
      alertCircleOutline,
      analyticsOutline,
      calendarOutline,
      cashOutline,
      checkmarkCircleOutline,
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

    if (!this.store.scope()) {
      this.tenantContent.listTenants().subscribe({
        next: (tenants) => {
          const tenant = tenants[0];
          if (!tenant) {
            return;
          }

          void this.store
            .setScope({
              gram_panchayat_id: tenant.slug,
              subdomain: tenant.slug,
            })
            .catch(() => undefined);
        },
      });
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
}
