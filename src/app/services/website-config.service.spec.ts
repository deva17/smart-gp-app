import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { MOCK_TENANT_CONFIGS } from '../data/mock-tenant-configs';
import type { PublicWebsiteConfig } from '../models/tenant-site-config';
import { createDefaultWebsiteFooterConfig } from '../models/website-config.model';

import { TenantContentService } from './tenant-content.service';
import { WebsiteConfigService } from './website-config.service';

describe('WebsiteConfigService', () => {
  it('emits the cached website first, then refreshes it from Supabase and updates the cache', async () => {
    const cachedWebsite = createWebsite('cached');
    const freshWebsite = createWebsite('fresh');
    const tenantContent = {
      getWebsiteManagerConfig: vi.fn().mockReturnValue(of(freshWebsite)),
      toPublicWebsiteConfig: vi.fn((website: PublicWebsiteConfig) => website),
    };
    TestBed.configureTestingModule({
      providers: [WebsiteConfigService, { provide: TenantContentService, useValue: tenantContent }],
    });
    const service = TestBed.inject(WebsiteConfigService);
    const privateService = service as unknown as {
      readLocal: (subdomain: string) => Promise<{ website: PublicWebsiteConfig } | null>;
      writeLocal: (website: PublicWebsiteConfig) => Promise<void>;
    };
    vi.spyOn(privateService, 'readLocal').mockResolvedValue({ website: cachedWebsite });
    const writeLocal = vi.spyOn(privateService, 'writeLocal').mockResolvedValue(undefined);

    const received: string[] = [];
    await new Promise<void>((resolve, reject) => {
      service.getPublicWebsiteConfig('baudhnagar').subscribe({
        next: (website) => {
          if (website) received.push(website.gram_panchayat_id);
        },
        error: reject,
        complete: resolve,
      });
    });

    expect(received).toEqual(['cached', 'fresh']);
    expect(tenantContent.getWebsiteManagerConfig).toHaveBeenCalledWith('baudhnagar');
    expect(writeLocal).toHaveBeenCalledWith(freshWebsite);
  });
});

function createWebsite(id: string): PublicWebsiteConfig {
  return {
    tenant: { ...MOCK_TENANT_CONFIGS[0], id },
    gram_panchayat_id: id,
    subdomain: 'baudhnagar.smartgpo.in',
    banners: [],
    overviewCards: [],
    citizenServices: [],
    fixedStats: { visible: false },
    adminOfficers: [],
    gpOfficeBearers: [],
    gpStaff: [],
    sections: [],
    footer: createDefaultWebsiteFooterConfig(MOCK_TENANT_CONFIGS[0]),
  };
}
