import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MOCK_TENANT_CONFIGS } from '../data/mock-tenant-configs';
import type { PublicWebsiteConfig, WebsiteManagerData } from '../models/tenant-site-config';

import { SupabaseService } from './supabase.service';
import { TenantContentService } from './tenant-content.service';

describe('TenantContentService public website config', () => {
  let service: TenantContentService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TenantContentService, { provide: SupabaseService, useValue: { client: {} } }],
    });
    service = TestBed.inject(TenantContentService);
  });

  it('publishes ordered banners and only visible sections for the subdomain portal', () => {
    const tenant = { ...MOCK_TENANT_CONFIGS[0], id: 'gp-1' };
    const website: PublicWebsiteConfig = {
      tenant,
      gram_panchayat_id: 'gp-1',
      subdomain: 'ghatboriko.smartgpo.in',
      banners: [
        { id: 'second', imageUrl: 'second.jpg', caption: 'दुसरा', order: 2 },
        { id: 'empty', imageUrl: '', caption: '', order: 3 },
        { id: 'first', imageUrl: 'first.jpg', caption: 'पहिला', order: 1 },
      ],
      overviewCards: [
        { id: 'visible-card', label: 'लोकसंख्या', value: '२५००', icon: 'people-outline', visible: true },
        { id: 'hidden-card', label: 'लपवा', value: '1', icon: 'home-outline', visible: false },
      ],
      citizenServices: [
        { id: 'service-1', title: 'जन्म दाखला', description: 'सेवा वर्णन', icon: 'document-outline', visible: true },
        { id: 'service-hidden', title: 'लपलेली सेवा', description: '', icon: '', visible: false },
      ],
      fixedStats: { visible: false },
      adminOfficers: [
        { id: 'officer-visible', photoUrl: 'officer.jpg', name: 'अधिकारी', designation: 'सचिव', visible: true },
        { id: 'officer-hidden', photoUrl: '', name: 'लपवा', designation: '', visible: false },
      ],
      gpOfficeBearers: [
        { id: 'bearer-1', photoUrl: '', name: 'सरपंच', designation: 'सरपंच', mobile: '', visible: true },
      ],
      gpStaff: [
        { id: 'staff-1', photoUrl: '', name: 'कर्मचारी', designation: '', mobile: '123', visible: true },
      ],
      sections: [
        { key: 'overview', title: 'एका नजरेत', visible: true, fields: [] },
        { key: 'onlineTax', title: 'कर', visible: true, fields: [] },
      ],
    };
    vi.spyOn(service, 'getWebsiteManagerConfig').mockReturnValue(of(website));

    const result: { value: PublicWebsiteConfig | null } = { value: null };
    service.getPublicWebsiteConfig('ghatboriko.smartgpo.in').subscribe((config) => {
      result.value = config;
    });

    expect(result.value?.banners.map((banner) => banner.id)).toEqual(['first', 'second']);
    expect(result.value?.sections.map((section) => section.key)).toEqual(['overview']);
    expect(result.value?.tenant.banner.slides.map((slide) => slide.imageUrl)).toEqual(['first.jpg', 'second.jpg']);
    expect(result.value?.overviewCards.map((card) => card.id)).toEqual(['visible-card']);
    expect(result.value?.citizenServices.map((service) => service.id)).toEqual(['service-1']);
    expect(result.value?.adminOfficers.map((person) => person.id)).toEqual(['officer-visible']);
    expect(result.value?.gpOfficeBearers[0].mobile).toBe('');
    expect(result.value?.gpStaff[0].id).toBe('staff-1');
    expect(result.value?.tenant.statistics.cards.map((card) => card.id)).toEqual(['visible-card']);
    expect(result.value?.tenant.citizenPortal.certificateServices[0].description).toBe('सेवा वर्णन');
    expect(result.value?.tenant.citizenPortal.staff[0].phone).toBe('123');
  });

  it('persists website data with the selected tenant id and subdomain', () => {
    const tenant = {
      ...MOCK_TENANT_CONFIGS[0],
      id: 'gp-42',
      domain: 'ghatboriko.smartgpo.in',
    };
    const website: WebsiteManagerData = {
      gram_panchayat_id: 'wrong-id',
      subdomain: 'wrong.example',
      banners: [],
      overviewCards: [],
      citizenServices: [],
      fixedStats: { visible: false },
      adminOfficers: [],
      gpOfficeBearers: [],
      gpStaff: [],
      sections: [],
    };
    const save = vi.spyOn(service, 'saveTenantConfig').mockReturnValue(of(undefined));

    service.saveWebsiteManagerConfig(tenant, website).subscribe();

    const savedConfig = save.mock.calls[0][0];
    expect(savedConfig.banner.websiteManager?.gram_panchayat_id).toBe('gp-42');
    expect(savedConfig.banner.websiteManager?.subdomain).toBe('ghatboriko.smartgpo.in');
  });
});
