import { describe, expect, it } from 'vitest';

import { TenantContentService } from './tenant-content.service';

describe('TenantContentService', () => {
  it('returns different mock configurations for each tenant', () => {
    const service = new TenantContentService();
    let ghatborikoMarathiName = '';
    let baudhnagarMarathiName = '';

    service.getTenantConfig('ghatboriko').subscribe((config) => {
      ghatborikoMarathiName = config?.name.mr ?? '';
    });
    service.getTenantConfig('baudhnagar').subscribe((config) => {
      baudhnagarMarathiName = config?.name.mr ?? '';
    });

    expect(ghatborikoMarathiName).not.toBe(baudhnagarMarathiName);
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
    let updatedBannerTitle = '';
    let updatedDistrict = '';
    let updatedPopulation = '';
    let updatedPopulationImage = '';
    let updatedCertificateDocument = '';
    let updatedOfficialPhoto = '';

    service.getTenantConfig('ghatboriko').subscribe((config) => {
      if (config) {
        config.name.en = 'Updated Panchayat';
        config.district.en = 'Satara';
        config.banner.slides[0].title.en = 'Updated banner';
        config.statistics.cards[0].value = '1234';
        config.statistics.cards[0].imageUrl = 'https://example.test/population.png';
        config.citizenPortal.certificateServices[0].documents[0] = 'अद्ययावत जन्म अहवाल';
        config.citizenPortal.administrativeOfficials[0].photoUrl = 'https://example.test/official.png';
        service.saveTenantConfig(config).subscribe();
      }
    });
    service.getTenantConfig('ghatboriko').subscribe((config) => {
      updatedName = config?.name.en ?? '';
      updatedDistrict = config?.district.en ?? '';
      updatedBannerTitle = config?.banner.slides[0].title.en ?? '';
      updatedPopulation = config?.statistics.cards[0].value ?? '';
      updatedPopulationImage = config?.statistics.cards[0].imageUrl ?? '';
      updatedCertificateDocument = config?.citizenPortal.certificateServices[0].documents[0] ?? '';
      updatedOfficialPhoto = config?.citizenPortal.administrativeOfficials[0].photoUrl ?? '';
    });

    expect(updatedName).toBe('Updated Panchayat');
    expect(updatedDistrict).toBe('Satara');
    expect(updatedBannerTitle).toBe('Updated banner');
    expect(updatedPopulation).toBe('1234');
    expect(updatedPopulationImage).toBe('https://example.test/population.png');
    expect(updatedCertificateDocument).toBe('अद्ययावत जन्म अहवाल');
    expect(updatedOfficialPhoto).toBe('https://example.test/official.png');
  });
});
