import { Component, inject, signal } from '@angular/core';
import type { OnInit } from '@angular/core';
import { IonContent, IonHeader, IonIcon, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, locationOutline } from 'ionicons/icons';
import { firstValueFrom } from 'rxjs';

import { CitizenDashboardPage } from '../home/home.page';
import { LanguageService } from '../services/language.service';
import { MobileTenantPreferenceService } from '../services/mobile-tenant-preference.service';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';
import { AppButtonComponent, LanguageSelectorComponent, SectionHeadingComponent } from '../shared';

@Component({
  selector: 'app-mobile-tenant-page',
  standalone: true,
  templateUrl: './mobile-tenant.page.html',
  styleUrls: ['./mobile-tenant.page.scss'],
  imports: [
    AppButtonComponent,
    CitizenDashboardPage,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonTitle,
    IonToolbar,
    LanguageSelectorComponent,
    SectionHeadingComponent,
  ],
})
export class MobileTenantPage implements OnInit {
  private readonly tenantContent = inject(TenantContentService);
  private readonly tenantPreference = inject(MobileTenantPreferenceService);
  readonly language = inject(LanguageService);

  readonly tenants = signal<TenantSummary[]>([]);
  readonly selectedTenantSlug = signal('');
  readonly activeTenantSlug = signal('');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly errorMessage = signal('');

  constructor() {
    addIcons({ checkmarkCircleOutline, locationOutline });
  }

  async ngOnInit(): Promise<void> {
    try {
      const tenants = await firstValueFrom(this.tenantContent.listTenants());
      this.tenants.set(tenants);
      const savedTenantSlug = await this.tenantPreference.getSelectedTenant();

      if (savedTenantSlug && tenants.some((tenant) => tenant.slug === savedTenantSlug)) {
        this.activeTenantSlug.set(savedTenantSlug);
        this.selectedTenantSlug.set(savedTenantSlug);
      } else if (savedTenantSlug) {
        this.errorMessage.set(this.language.translate('savedSiteUnavailable'));
      }
    } catch {
      this.errorMessage.set(this.language.translate('loadPreferenceFailed'));
    } finally {
      this.loading.set(false);
    }
  }

  selectTenant(slug: string): void {
    this.selectedTenantSlug.set(slug);
    this.errorMessage.set('');
  }

  async continueToDashboard(): Promise<void> {
    const selectedTenantSlug = this.selectedTenantSlug();
    if (!this.tenants().some((tenant) => tenant.slug === selectedTenantSlug)) {
      this.errorMessage.set(this.language.translate('chooseBeforeContinue'));
      return;
    }

    this.saving.set(true);
    this.errorMessage.set('');
    try {
      await this.tenantPreference.saveSelectedTenant(selectedTenantSlug);
      this.activeTenantSlug.set(selectedTenantSlug);
    } catch {
      this.errorMessage.set(this.language.translate('savePreferenceFailed'));
    } finally {
      this.saving.set(false);
    }
  }

  changeTenant(): void {
    this.selectedTenantSlug.set(this.activeTenantSlug());
    this.activeTenantSlug.set('');
  }
}
