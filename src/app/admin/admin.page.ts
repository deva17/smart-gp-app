import { Component, inject } from '@angular/core';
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
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';
import { AppButtonComponent, SectionHeadingComponent } from '../shared';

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
    SectionHeadingComponent,
  ],
})
export class AdminPage implements OnInit {
  private readonly tenantContent = inject(TenantContentService);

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
      },
      error: () => {
        this.statusMessage = 'Unable to load Panchayat previews.';
      },
    });
  }

  loadTenant(slug: string): void {
    this.selectedTenantSlug = slug;
    this.statusMessage = '';
    this.tenantContent.getTenantConfig(slug).subscribe({
      next: (config) => {
        this.config = config;
      },
      error: () => {
        this.config = null;
        this.statusMessage = 'Unable to load this Panchayat configuration.';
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

  save(): void {
    if (!this.config) {
      return;
    }

    this.saving = true;
    this.statusMessage = '';
    this.tenantContent.saveTenantConfig(this.config).subscribe({
      next: () => {
        this.statusMessage =
          'Preview saved in memory for this session. Database and API integration are not connected yet.';
        this.saving = false;
      },
      error: () => {
        this.statusMessage = 'Unable to save this preview.';
        this.saving = false;
      },
    });
  }

  trackSection(_index: number, section: DashboardSection): string {
    return section.id;
  }
}
