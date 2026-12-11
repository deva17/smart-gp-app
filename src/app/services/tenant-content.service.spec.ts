import { describe, expect, it } from 'vitest';

import { TenantContentService } from './tenant-content.service';

describe('TenantContentService', () => {
  it('returns different mock configurations for each tenant', () => {
    const service = new TenantContentService();
    let ghatborikoName = '';
    let baudhnagarName = '';

    service.getTenantConfig('ghatboriko').subscribe((config) => {
      ghatborikoName = config?.name ?? '';
    });
    service.getTenantConfig('baudhnagar').subscribe((config) => {
      baudhnagarName = config?.name ?? '';
    });

    expect(ghatborikoName).not.toBe(baudhnagarName);
  });

  it('returns null for an unconfigured tenant', () => {
    const service = new TenantContentService();
    let result: unknown = 'not loaded';

    service.getTenantConfig('unknown').subscribe((config) => {
      result = config;
    });

    expect(result).toBeNull();
  });

  it('keeps saved preview changes isolated from the original fixtures', () => {
    const service = new TenantContentService();
    let updatedName = '';

    service.getTenantConfig('ghatboriko').subscribe((config) => {
      if (config) {
        config.name = 'Updated Panchayat';
        service.saveTenantConfig(config).subscribe();
      }
    });
    service.getTenantConfig('ghatboriko').subscribe((config) => {
      updatedName = config?.name ?? '';
    });

    expect(updatedName).toBe('Updated Panchayat');
  });
});
