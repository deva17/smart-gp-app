import { Component, inject, ChangeDetectorRef } from '@angular/core';
import type { OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonContent,
  IonHeader,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';

import type { DashboardSection, TenantSiteConfig } from '../models/tenant-site-config';
import { LanguageService } from '../services/language.service';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';
import { AppButtonComponent, LanguageSelectorComponent, SectionHeadingComponent } from '../shared';

@Component({
  selector: 'app-admin-page',
  standalone: true,
  templateUrl: './admin.page.html',
  styleUrls: ['./admin.page.scss'],
  imports: [
    FormsModule,
    IonContent,
    IonHeader,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    IonTitle,
    IonToggle,
    IonToolbar,
    AppButtonComponent,
    LanguageSelectorComponent,
    SectionHeadingComponent,
  ],
})
export class AdminPage implements OnInit {
  private readonly tenantContent = inject(TenantContentService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly language = inject(LanguageService);

  tenants: TenantSummary[] = [];
  selectedTenantSlug = '';
  config: TenantSiteConfig | null = null;
  saving = false;
  statusMessage = '';

    ngOnInit(): void {
    this.tenantContent.listTenants().subscribe({
      next: (tenants) => {
        this.tenants = tenants;
        if (tenants.length > 0) {
          this.loadTenant(tenants[0].slug);
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.statusMessage = this.language.translate('loadSitesFailed');
        this.cdr.markForCheck();
      },
    });
  }

  loadTenant(slug: string): void {
    this.selectedTenantSlug = slug;
    this.statusMessage = '';
    this.tenantContent.getTenantConfig(slug).subscribe({
      next: (config) => {
        this.config = config;
        this.cdr.markForCheck();
      },
      error: () => {
        this.config = null;
        this.statusMessage = this.language.translate('loadSiteFailed');
        this.cdr.markForCheck();
      },
    });
  }

  moveSection(index: number, offset: -1 | 1): void {
    if (!this.config) {
      return;
    }

    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= this.config.sections.length) {
      return;
    }

    const [section] = this.config.sections.splice(index, 1);
    this.config.sections.splice(targetIndex, 0, section);
  }

  addBannerSlide(): void {
    if (!this.config) {
      return;
    }

    const sharedSlide = this.config.banner.slides[0];
    const emptyText = { mr: '', hi: '', en: '' };
    this.config.banner.slides.push({
      imageUrl: '',
      title: sharedSlide ? { ...sharedSlide.title } : { ...emptyText },
      message: sharedSlide ? { ...sharedSlide.message } : { ...emptyText },
    });
  }

  removeBannerSlide(index: number): void {
    if (!this.config || this.config.banner.slides.length <= 1) {
      return;
    }

    const [removedSlide] = this.config.banner.slides.splice(index, 1);
    if (index === 0 && removedSlide && this.config.banner.slides[0]) {
      this.config.banner.slides[0].title = { ...removedSlide.title };
      this.config.banner.slides[0].message = { ...removedSlide.message };
    }
  }

  parseDocumentList(value: string): string[] {
    return value
      .split(/\r?\n/)
      .map((document) => document.trim())
      .filter(Boolean);
  }

    save(): void {
    if (!this.config) {
      return;
    }

    this.saving = true;
    this.statusMessage = '';
    this.tenantContent.saveTenantConfig(this.config).subscribe({
      next: () => {
        this.statusMessage = this.language.translate('previewSaved');
        this.saving = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.statusMessage = this.language.translate('previewSaveFailed');
        this.saving = false;
        this.cdr.markForCheck();
      },
    });
  }

  trackSection(_index: number, section: DashboardSection): string {
    return section.id;
  }

  trackBannerSlide(index: number): number {
    return index;
  }
}
