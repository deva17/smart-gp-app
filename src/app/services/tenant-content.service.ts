import { Injectable } from '@angular/core';
import { of } from 'rxjs';
import type { Observable } from 'rxjs';

import { MOCK_TENANT_CONFIGS } from '../data/mock-tenant-configs';
import type { TenantSiteConfig } from '../models/tenant-site-config';

export type TenantSummary = Pick<TenantSiteConfig, 'slug' | 'name' | 'villageName'>;

function cloneConfig(config: TenantSiteConfig): TenantSiteConfig {
  return {
    ...config,
    announcement: { ...config.announcement },
    summaryCards: config.summaryCards.map((card) => ({ ...card })),
    sections: config.sections.map((section) => ({
      ...section,
      items: section.items.map((item) => ({ ...item })),
    })),
  };
}

@Injectable({ providedIn: 'root' })
export class TenantContentService {
  private readonly configs = new Map(MOCK_TENANT_CONFIGS.map((config) => [config.slug, cloneConfig(config)]));

  getTenantConfig(slug: string): Observable<TenantSiteConfig | null> {
    const config = this.configs.get(slug);
    return of(config ? cloneConfig(config) : null);
  }

  listTenants(): Observable<TenantSummary[]> {
    return of(
      Array.from(this.configs.values(), ({ slug, name, villageName }) => ({
        slug,
        name,
        villageName,
      })),
    );
  }

  saveTenantConfig(config: TenantSiteConfig): Observable<void> {
    this.configs.set(config.slug, cloneConfig(config));
    return of(undefined);
  }
}
