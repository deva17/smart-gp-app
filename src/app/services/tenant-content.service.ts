import { Injectable } from '@angular/core';
import { of } from 'rxjs';
import type { Observable } from 'rxjs';

import { MOCK_TENANT_CONFIGS } from '../data/mock-tenant-configs';
import type { TenantSiteConfig } from '../models/tenant-site-config';

export type TenantSummary = Pick<TenantSiteConfig, 'slug' | 'name' | 'villageName'>;

function cloneConfig(config: TenantSiteConfig): TenantSiteConfig {
  return {
    ...config,
    name: { ...config.name },
    subtitle: { ...config.subtitle },
    villageName: { ...config.villageName },
    panchayatSamiti: { ...config.panchayatSamiti },
    district: { ...config.district },
    state: { ...config.state },
    welcomeTitle: { ...config.welcomeTitle },
    welcomeMessage: { ...config.welcomeMessage },
    banner: {
      ...config.banner,
      slides: config.banner.slides.map((slide) => ({
        ...slide,
        title: { ...slide.title },
        message: { ...slide.message },
      })),
    },
    announcement: {
      label: { ...config.announcement.label },
      title: { ...config.announcement.title },
    },
    summaryCards: config.summaryCards.map((card) => ({
      ...card,
      label: { ...card.label },
    })),
    sections: config.sections.map((section) => ({
      ...section,
      eyebrow: { ...section.eyebrow },
      title: { ...section.title },
      items: section.items.map((item) => ({
        ...item,
        title: { ...item.title },
      })),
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
