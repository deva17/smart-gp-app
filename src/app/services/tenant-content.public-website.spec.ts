import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MOCK_TENANT_CONFIGS } from '../data/mock-tenant-configs';
import type { PublicWebsiteConfig, WebsiteManagerData } from '../models/tenant-site-config';
import { createDefaultWebsiteFooterConfig } from '../models/website-config.model';

import { SupabaseService } from './supabase.service';
import { TenantContentService } from './tenant-content.service';

describe('TenantContentService public website config', () => {
  let service: TenantContentService;
  let supabaseFrom: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    supabaseFrom = vi.fn();
    TestBed.configureTestingModule({
      providers: [TenantContentService, { provide: SupabaseService, useValue: { client: { from: supabaseFrom } } }],
    });
    service = TestBed.inject(TenantContentService);
  });

  it('creates default site config when a tenant has no config row yet', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'gp-42',
        slug: 'ghatboriko',
        domain: 'ghatboriko.smartgpo.in',
        name: { mr: 'घाटबोरी', hi: 'घाटबोरी', en: 'Ghatboriko' },
        subtitle: null,
        village_name: { mr: 'घाटबोरी', hi: 'घाटबोरी', en: 'Ghatboriko' },
        is_active: true,
        config: null,
      },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const or = vi.fn().mockReturnValue({ eq });
    const select = vi.fn().mockReturnValue({ setHeader: vi.fn().mockReturnValue({ or }) });
    const globalMaybeSingle = vi.fn().mockResolvedValue({
      data: {
        admin_officers: [
          {
            id: 'global-ceo',
            photoUrl: 'global-ceo.jpg',
            name: 'Shared CEO',
            designation: 'Chief Executive Officer',
            visible: true,
          },
        ],
      },
      error: null,
    });
    const globalEq = vi.fn().mockReturnValue({ maybeSingle: globalMaybeSingle });
    const globalSelect = vi.fn().mockReturnValue({ setHeader: vi.fn().mockReturnValue({ eq: globalEq }) });
    supabaseFrom.mockImplementation((table: string) =>
      table === 'tenants' ? { select } : { select: globalSelect },
    );

    const config = await firstValueFrom(service.getTenantConfig('ghatboriko'));

    expect(config).toMatchObject({
      id: 'gp-42',
      panchayatSamiti: { mr: '', hi: '', en: '' },
      banner: { enabled: false, slides: [] },
      statistics: { enabled: false, source: '', cards: [] },
      citizenPortal: {
        certificateServices: [],
        administrativeOfficials: [
          {
            id: 'global-ceo',
            photoUrl: 'global-ceo.jpg',
            name: 'Shared CEO',
            role: 'Chief Executive Officer',
            phone: '',
          },
        ],
        panchayatOfficials: [],
        staff: [],
      },
    });
    const website = await firstValueFrom(service.getWebsiteManagerConfig('ghatboriko'));
    expect(website?.footer).toMatchObject({
      visible: true,
      showNewsletter: true,
      email: 'gp.ghatboriko@smartgpo.in',
    });
  });

  it('fills missing localized announcement text from an existing default row', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'gp-42',
        slug: 'ghatboriko',
        domain: 'ghatboriko.smartgpo.in',
        name: { mr: 'घाटबोरी', hi: 'घाटबोरी', en: 'Ghatboriko' },
        subtitle: {},
        village_name: { mr: 'घाटबोरी', hi: 'घाटबोरी', en: 'Ghatboriko' },
        is_active: true,
        config: { announcement: {} },
      },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const or = vi.fn().mockReturnValue({ eq });
    const select = vi.fn().mockReturnValue({ setHeader: vi.fn().mockReturnValue({ or }) });
    const globalMaybeSingle = vi.fn().mockResolvedValue({
      data: { admin_officers: [] },
      error: null,
    });
    const globalEq = vi.fn().mockReturnValue({ maybeSingle: globalMaybeSingle });
    const globalSelect = vi.fn().mockReturnValue({ setHeader: vi.fn().mockReturnValue({ eq: globalEq }) });
    supabaseFrom.mockImplementation((table: string) =>
      table === 'tenants' ? { select } : { select: globalSelect },
    );

    const config = await firstValueFrom(service.getTenantConfig('ghatboriko'));

    expect(config?.announcement).toEqual({
      label: { mr: '', hi: '', en: '' },
      title: { mr: '', hi: '', en: '' },
    });
  });

  it('uses the shared official list instead of tenant-specific official records', async () => {
    const sharedOfficials = [
      {
        id: 'global-ceo',
        photoUrl: 'global-ceo.jpg',
        name: 'Shared CEO',
        designation: 'Chief Executive Officer',
        visible: true,
      },
    ];
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'gp-77',
        slug: 'other-village',
        domain: 'other-village.smartgpo.in',
        name: { mr: 'गाव', hi: 'गाव', en: 'Village' },
        subtitle: null,
        village_name: { mr: 'गाव', hi: 'गाव', en: 'Village' },
        is_active: true,
        config: {
          citizen_portal: {
            administrativeOfficials: [
              { id: 'local-ceo', name: 'Local CEO', role: 'CEO', photoUrl: 'local.jpg', phone: '' },
            ],
            certificateServices: [],
            panchayatOfficials: [],
            staff: [],
          },
          banner: {
            enabled: false,
            slides: [],
            websiteManager: { adminOfficers: [{ id: 'local-ceo' }] },
          },
        },
      },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const or = vi.fn().mockReturnValue({ eq });
    const select = vi.fn().mockReturnValue({ setHeader: vi.fn().mockReturnValue({ or }) });
    const globalMaybeSingle = vi.fn().mockResolvedValue({
      data: { admin_officers: sharedOfficials },
      error: null,
    });
    const globalEq = vi.fn().mockReturnValue({ maybeSingle: globalMaybeSingle });
    const globalSelect = vi.fn().mockReturnValue({ setHeader: vi.fn().mockReturnValue({ eq: globalEq }) });
    supabaseFrom.mockImplementation((table: string) =>
      table === 'tenants' ? { select } : { select: globalSelect },
    );

    const config = await firstValueFrom(service.getTenantConfig('other-village'));

    expect(config?.citizenPortal.administrativeOfficials).toEqual([
      {
        id: 'global-ceo',
        name: 'Shared CEO',
        role: 'Chief Executive Officer',
        photoUrl: 'global-ceo.jpg',
        phone: '',
      },
    ]);
    expect(config?.banner.websiteManager?.adminOfficers).toEqual(sharedOfficials);
    const website = await firstValueFrom(service.getWebsiteManagerConfig('other-village'));
    expect(website?.footer).toMatchObject({
      visible: true,
      showNewsletter: true,
      email: 'gp.other-village@smartgpo.in',
    });
  });

  it('saves website config to Supabase and serves it to a subdomain GET', async () => {
    const tenant = {
      ...MOCK_TENANT_CONFIGS[0],
      id: 'gp-42',
      domain: 'ghatboriko.smartgpo.in',
    };
    const website: WebsiteManagerData = {
      gram_panchayat_id: 'wrong-id',
      subdomain: 'wrong.example',
      banners: [{ id: 'hero', imageUrl: 'https://cdn.example/hero.jpg', caption: 'Updated hero', order: 1 }],
      overviewCards: [
        { id: 'population', label: 'लोकसंख्या', value: '२५००', icon: 'people-outline', visible: true },
      ],
      citizenServices: [
        {
          id: 'birth-certificate',
          title: 'जन्म दाखला',
          description: 'अर्जासह ओळखपत्र जोडा',
          icon: 'document-outline',
          visible: true,
        },
      ],
      fixedStats: { visible: false },
      adminOfficers: [
        {
          id: 'official-1',
          photoUrl: 'https://cdn.example/official.jpg',
          name: 'Updated official',
          designation: 'Secretary',
          visible: true,
        },
      ],
      gpOfficeBearers: [],
      gpStaff: [],
      footer: {
        ...createDefaultWebsiteFooterConfig(tenant),
        email: 'gp.ghatboriko@smartgpo.in',
        officeHours: 'सोमवार ते शनिवार',
      },
      sections: [
        { key: 'overview', title: 'एका नजरेत', visible: true, fields: [] },
        {
          key: 'announcements',
          title: 'महत्त्वाच्या सूचना',
          visible: true,
          fields: [{ id: 'notice-text', label: 'सूचना मजकूर', type: 'text', value: 'नवीन सूचना', optional: true }],
        },
      ],
    };
    const single = vi.fn().mockResolvedValue({ data: { tenant_id: 'gp-42' }, error: null });
    const selectWrite = vi.fn().mockReturnValue({ single });
    const upsert = vi.fn().mockReturnValue({ select: selectWrite });
    const globalSingle = vi.fn().mockResolvedValue({ data: { id: 'default' }, error: null });
    const globalSelectWrite = vi.fn().mockReturnValue({ single: globalSingle });
    const globalUpsert = vi.fn().mockReturnValue({ select: globalSelectWrite });
    supabaseFrom.mockImplementation((table: string) =>
      table === 'global_website_config' ? { upsert: globalUpsert } : { upsert },
    );

    await firstValueFrom(service.saveWebsiteManagerConfig(tenant, website));

    expect(supabaseFrom).toHaveBeenCalledWith('tenant_site_configs');
    expect(supabaseFrom).toHaveBeenCalledWith('global_website_config');
    expect(globalUpsert).toHaveBeenCalledWith(
      { id: 'default', admin_officers: website.adminOfficers },
      { onConflict: 'id' },
    );
    const savedConfig = upsert.mock.calls[0][0];
    expect(savedConfig).toMatchObject({
      tenant_id: 'gp-42',
      banner: {
        slides: [
          {
            imageUrl: 'https://cdn.example/hero.jpg',
            title: { mr: 'Updated hero', hi: 'Updated hero', en: 'Updated hero' },
          },
        ],
        websiteManager: {
          ...website,
          gram_panchayat_id: 'gp-42',
          subdomain: tenant.domain,
          footer: expect.objectContaining({
            email: 'gp.ghatboriko@smartgpo.in',
            officeHours: 'सोमवार ते शनिवार',
          }),
        },
      },
      citizen_portal: {
        administrativeOfficials: [
          {
            id: 'official-1',
            name: 'Updated official',
            role: 'Secretary',
            photoUrl: 'https://cdn.example/official.jpg',
          },
        ],
      },
    });
    expect(savedConfig.citizen_portal.certificateServices).toContainEqual(
      expect.objectContaining({
        id: 'birth-certificate',
        title: 'जन्म दाखला',
        description: 'अर्जासह ओळखपत्र जोडा',
      }),
    );
    expect(savedConfig.statistics.cards).toContainEqual(
      expect.objectContaining({
        id: 'population',
        label: expect.objectContaining({ mr: 'लोकसंख्या' }),
        value: '२५००',
      }),
    );
    expect(savedConfig.announcement.title.mr).toBe('नवीन सूचना');
    expect(upsert).toHaveBeenCalledWith(expect.anything(), { onConflict: 'tenant_id' });
    expect(selectWrite).toHaveBeenCalledWith('tenant_id');

    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: tenant.id,
        slug: tenant.slug,
        domain: tenant.domain,
        name: tenant.name,
        subtitle: tenant.subtitle,
        village_name: tenant.villageName,
        is_active: true,
        config: [savedConfig],
      },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const or = vi.fn().mockReturnValue({ eq });
    const selectRead = vi.fn().mockReturnValue({ setHeader: vi.fn().mockReturnValue({ or }) });
    const globalReadMaybeSingle = vi.fn().mockResolvedValue({
      data: { admin_officers: website.adminOfficers },
      error: null,
    });
    const globalReadEq = vi.fn().mockReturnValue({ maybeSingle: globalReadMaybeSingle });
    const globalReadSelect = vi.fn().mockReturnValue({ setHeader: vi.fn().mockReturnValue({ eq: globalReadEq }) });
    supabaseFrom.mockImplementation((table: string) =>
      table === 'tenants' ? { select: selectRead } : { select: globalReadSelect },
    );

    const published = await firstValueFrom(service.getPublicWebsiteConfig(tenant.domain));
    expect(published?.banners).toEqual(website.banners);
    expect(published?.adminOfficers).toEqual(website.adminOfficers);
    expect(published?.footer.email).toBe('gp.ghatboriko@smartgpo.in');
    expect(published?.tenant.banner.slides[0].imageUrl).toBe('https://cdn.example/hero.jpg');
  });

  it('publishes ordered banners and only visible sections for the subdomain portal', () => {
    const tenant = {
      ...MOCK_TENANT_CONFIGS[0],
      id: 'gp-1',
      statistics: {
        ...MOCK_TENANT_CONFIGS[0].statistics,
        cards: MOCK_TENANT_CONFIGS[0].statistics.cards.map((card, index) =>
          index === 0
            ? { ...card, id: 'visible-card', imageUrl: 'https://cdn.example/population.jpg' }
            : card,
        ),
      },
    };
    const website: PublicWebsiteConfig = {
      tenant,
      gram_panchayat_id: 'gp-1',
      subdomain: 'ghatboriko.smartgpo.in',
      banners: [
        { id: 'second', imageUrl: 'second.jpg', caption: 'दुसरा', order: 2 },
        { id: 'hidden', imageUrl: 'hidden.jpg', caption: 'लपवा', order: 0, visible: false },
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
      footer: {
        ...createDefaultWebsiteFooterConfig(tenant),
        quickLinks: [
          { id: 'visible-link', label: 'दुवा', url: '/visible', visible: true },
          { id: 'hidden-link', label: 'लपवा', url: '/hidden', visible: false },
        ],
      },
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
    expect(result.value?.footer.quickLinks.map((link) => link.id)).toEqual(['visible-link']);
    expect(result.value?.tenant.statistics.cards.map((card) => card.id)).toEqual(['visible-card']);
    expect(result.value?.tenant.statistics.cards[0].imageUrl).toBe('https://cdn.example/population.jpg');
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
      adminOfficers: [
        {
          id: 'manager-official',
          photoUrl: 'manager.jpg',
          name: 'Website manager official',
          designation: 'Officer',
          visible: false,
        },
      ],
      gpOfficeBearers: [],
      gpStaff: [],
      footer: {
        ...createDefaultWebsiteFooterConfig(tenant),
        email: 'gp.ghatboriko@smartgpo.in',
      },
      sections: [
        {
          key: 'announcements',
          title: 'महत्त्वाच्या सूचना',
          visible: true,
          fields: [{ id: 'notice-text', label: 'सूचना मजकूर', type: 'text', value: 'नवीन सूचना', optional: true }],
        },
      ],
    };
    const save = vi.spyOn(service, 'saveTenantConfig').mockReturnValue(of(undefined));

    service.saveWebsiteManagerConfig(tenant, website).subscribe();

    const savedConfig = save.mock.calls[0][0];
    expect(savedConfig.banner.websiteManager?.gram_panchayat_id).toBe('gp-42');
    expect(savedConfig.banner.websiteManager?.subdomain).toBe('ghatboriko.smartgpo.in');
    expect(savedConfig.banner.websiteManager?.footer.email).toBe('gp.ghatboriko@smartgpo.in');
    expect(savedConfig.announcement.title.mr).toBe('नवीन सूचना');
    expect(savedConfig.citizenPortal.administrativeOfficials).toContainEqual({
      id: 'manager-official',
      name: 'Website manager official',
      role: 'Officer',
      photoUrl: 'manager.jpg',
      phone: '',
    });
  });

  it('updates website manager profiles from changed admin profiles and preserves visibility', () => {
    const tenant = {
      ...MOCK_TENANT_CONFIGS[0],
      id: 'gp-42',
      domain: 'ghatboriko.smartgpo.in',
      banner: {
        ...MOCK_TENANT_CONFIGS[0].banner,
        websiteManager: {
          gram_panchayat_id: 'gp-42',
          subdomain: 'ghatboriko.smartgpo.in',
          banners: [],
          overviewCards: [],
          citizenServices: [],
          fixedStats: { visible: false },
          adminOfficers: [
            {
              id: 'official-1',
              photoUrl: 'old.jpg',
              name: 'Old name',
              designation: 'Old role',
              visible: false,
            },
            {
              id: 'unchanged-official',
              photoUrl: 'manager-current.jpg',
              name: 'Manager current name',
              designation: 'Manager current role',
              visible: true,
            },
            {
              id: 'manager-only',
              photoUrl: 'extra.jpg',
              name: 'Manager-only person',
              designation: 'Officer',
              visible: true,
            },
          ],
          gpOfficeBearers: [],
          gpStaff: [],
          footer: createDefaultWebsiteFooterConfig(MOCK_TENANT_CONFIGS[0]),
          sections: [],
        },
      },
      citizenPortal: {
        ...MOCK_TENANT_CONFIGS[0].citizenPortal,
        administrativeOfficials: [
          {
            id: 'official-1',
            photoUrl: 'new.jpg',
            name: 'New name',
            role: 'New role',
            phone: '',
          },
          {
            id: 'unchanged-official',
            photoUrl: 'legacy.jpg',
            name: 'Legacy name',
            role: 'Legacy role',
            phone: '',
          },
        ],
      },
    };

    const synced = service.syncWebsiteManagerProfilesFromCitizenPortal(tenant, {
      administrativeOfficials: [
        {
          id: 'official-1',
          photoUrl: 'old.jpg',
          name: 'Old name',
          role: 'Old role',
          phone: '',
        },
        {
          id: 'unchanged-official',
          photoUrl: 'legacy.jpg',
          name: 'Legacy name',
          role: 'Legacy role',
          phone: '',
        },
      ],
      panchayatOfficials: tenant.citizenPortal.panchayatOfficials,
      staff: tenant.citizenPortal.staff,
    });

    expect(synced.banner.websiteManager?.adminOfficers).toEqual([
      {
        id: 'official-1',
        photoUrl: 'new.jpg',
        name: 'New name',
        designation: 'New role',
        visible: false,
      },
      {
        id: 'unchanged-official',
        photoUrl: 'manager-current.jpg',
        name: 'Manager current name',
        designation: 'Manager current role',
        visible: true,
      },
      {
        id: 'manager-only',
        photoUrl: 'extra.jpg',
        name: 'Manager-only person',
        designation: 'Officer',
        visible: true,
      },
    ]);
  });

  it('syncs site-content banner edits into the public website manager config', () => {
    const tenant = {
      ...MOCK_TENANT_CONFIGS[0],
      id: 'gp-42',
      domain: 'ghatboriko.smartgpo.in',
      banner: {
        ...MOCK_TENANT_CONFIGS[0].banner,
        enabled: true,
        slides: [
          {
            imageUrl: 'https://cdn.example/new-hero.jpg',
            title: { mr: 'नवीन बॅनर', hi: 'नया बैनर', en: 'New banner' },
            message: { mr: '', hi: '', en: '' },
          },
        ],
        websiteManager: {
          gram_panchayat_id: 'gp-42',
          subdomain: 'ghatboriko.smartgpo.in',
          banners: [
            {
              id: 'hero-id',
              imageUrl: 'https://cdn.example/old-hero.jpg',
              caption: 'जुना बॅनर',
              order: 1,
            },
          ],
          overviewCards: [],
          citizenServices: [],
          fixedStats: { visible: false },
          adminOfficers: [],
          gpOfficeBearers: [],
          gpStaff: [],
          footer: createDefaultWebsiteFooterConfig(MOCK_TENANT_CONFIGS[0]),
          sections: [],
        },
      },
    };

    const synced = service.syncWebsiteManagerBannersFromTenantConfig(tenant);

    expect(synced.banner.websiteManager?.banners).toEqual([
      {
        id: 'hero-id',
        imageUrl: 'https://cdn.example/new-hero.jpg',
        caption: 'नवीन बॅनर',
        order: 1,
      },
    ]);
  });
});
