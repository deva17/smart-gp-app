import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { MOCK_TENANT_CONFIGS } from '../data/mock-tenant-configs';
import type { LocalBusinessRecord } from '../models/local-business';
import type { WebsiteSection } from '../models/tenant-site-config';
import { AuthService } from '../services/auth.service';
import { GpBuildingsService } from '../services/gp-buildings.service';
import { LocalBusinessesService } from '../services/local-businesses.service';
import { TenantContentService } from '../services/tenant-content.service';
import { TenantMediaService } from '../services/tenant-media.service';
import { WebsiteConfigService } from '../services/website-config.service';

import { WebsiteManagerPage } from './website-manager.page';

describe('WebsiteManagerPage', () => {
  it('saves business rows and buildings before publishing the website config', async () => {
    const calls: string[] = [];
    const saveWebsiteConfig = vi.fn(() => {
      calls.push('website');
      return of({ published: true, localCached: true });
    });
    const saveBuildingsConfig = vi.fn(() => {
      calls.push('buildings');
      return of({ published: true, localCached: true });
    });
    const saveBusiness = vi.fn(async (record: LocalBusinessRecord) => {
      calls.push('business');
      return { ...record, selectedPhoto: null };
    });
    const tenant = {
      ...MOCK_TENANT_CONFIGS[0],
      id: 'tenant-1',
      slug: 'baudhnagar',
      domain: 'baudhnagar.smartgpo.in',
    };

    await TestBed.configureTestingModule({
      imports: [WebsiteManagerPage],
      providers: [
        { provide: TenantContentService, useValue: { listTenants: () => of([]) } },
        { provide: WebsiteConfigService, useValue: { getWebsiteConfig: () => of(null), saveWebsiteConfig } },
        {
          provide: GpBuildingsService,
          useValue: {
            getPublicBuildingsBySubdomain: () => of({ config: null, fromCache: false }),
            saveBuildingsConfig,
            uploadBuildingPhoto: vi.fn(),
          },
        },
        {
          provide: LocalBusinessesService,
          useValue: { getAdminBusinesses: vi.fn().mockResolvedValue([]), saveBusiness, deleteBusiness: vi.fn() },
        },
        { provide: TenantMediaService, useValue: { uploadImage: vi.fn() } },
        {
          provide: AuthService,
          useValue: {
            user: signal(null),
            isSuperAdmin: signal(true),
            hasFullAdminAccess: signal(true),
            assignedTenants: signal([]),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WebsiteManagerPage);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    page.tenants.set([
      {
        id: tenant.id,
        slug: tenant.slug,
        domain: tenant.domain,
        name: tenant.name,
        villageName: tenant.villageName,
      },
    ]);
    page.selectedSlug.set(tenant.slug);
    page.config.set(tenant);
    page.footer.update((footer) => ({ ...footer, email: 'gp.baudhnagar@smartgpo.in' }));
    page.buildingsConfig.set({
      gram_panchayat_id: tenant.id,
      subdomain: tenant.domain,
      visible: true,
      title: 'शासकीय इमारती',
      subtitle: '',
      villages: [],
    });
    page.localBusinesses.set([
      {
        id: 'business-1',
        gram_panchayat_id: tenant.id,
        subdomain: tenant.domain,
        category: 'कृषी',
        business_name: 'जय किसान',
        subtitle: '',
        contact_number: '',
        address_or_ward: '',
        photo_url: '',
        valid_until: null,
        visible: true,
        sort_order: 0,
        updated_at: new Date().toISOString(),
        selectedPhoto: null,
      },
    ]);

    await page.save();

    expect(calls).toEqual(['business', 'buildings', 'website']);
    expect(saveWebsiteConfig).toHaveBeenCalledWith(
      tenant.id,
      tenant.domain,
      expect.objectContaining({
        gram_panchayat_id: tenant.id,
        footer: expect.objectContaining({ email: 'gp.baudhnagar@smartgpo.in' }),
      }),
      undefined,
      true,
    );
    expect(page.statusMessage()).toContain('माहिती यशस्वीरित्या जतन झाली');
  });

  it('adds an unlimited number of banners and marks changed optional fields', async () => {
    await TestBed.configureTestingModule({
      imports: [WebsiteManagerPage],
      providers: [
        { provide: TenantContentService, useValue: { listTenants: () => of([]) } },
        { provide: WebsiteConfigService, useValue: { getWebsiteConfig: () => of(null) } },
        {
          provide: GpBuildingsService,
          useValue: {
            getPublicBuildingsBySubdomain: () => of({ config: null, fromCache: false }),
            saveBuildingsConfig: () => of({ published: true, localCached: true }),
            uploadBuildingPhoto: vi.fn(),
          },
        },
        {
          provide: LocalBusinessesService,
          useValue: {
            getAdminBusinesses: vi.fn().mockResolvedValue([]),
            saveBusiness: vi.fn(),
            deleteBusiness: vi.fn(),
          },
        },
        { provide: TenantMediaService, useValue: { uploadImage: vi.fn() } },
        {
          provide: AuthService,
          useValue: {
            user: signal(null),
            isSuperAdmin: signal(false),
            hasFullAdminAccess: signal(false),
            assignedTenants: signal([]),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WebsiteManagerPage);
    const page = fixture.componentInstance;
    fixture.detectChanges();

    page.language.currentLanguage.set('en');
    expect(
      page.footerLinkLabel('quickLinks', {
        id: 'home',
        label: 'मुख्य पृष्ठ व डॅशबोर्ड',
        url: '#site-home',
        visible: true,
      }),
    ).toBe('Home and dashboard');
    expect(
      page.footerLinkLabel('quickLinks', {
        id: 'home',
        label: 'Custom tenant link',
        url: '#custom',
        visible: true,
      }),
    ).toBe('Custom tenant link');

    for (let index = 0; index < 12; index += 1) {
      page.addBanner();
    }

    expect(page.banners()).toHaveLength(12);
    expect(new Set(page.banners().map((banner) => banner.id)).size).toBe(12);

    const overview: WebsiteSection = {
      key: 'overview',
      title: 'ग्रामपंचायत एका नजरेत',
      visible: true,
      fields: [{ id: 'literacy', label: 'साक्षरता', type: 'percentage', value: '', optional: true }],
    };
    page.sections.set([overview]);
    page.savedSections.set([overview]);
    page.updateSectionField('overview', 'literacy', '82');

    expect(page.isFieldEdited(page.sections()[0], page.sections()[0].fields[0])).toBe(true);
    expect(page.displayValue({ ...overview.fields[0], value: '' })).toBe('—');

    page.addOverviewCard();
    const card = page.overviewCards()[0];
    page.updateOverviewCard(card.id, { label: 'लोकसंख्या', value: '२,५००' });
    expect(page.overviewCards()[0]).toMatchObject({ label: 'लोकसंख्या', value: '२,५००' });
    page.removeOverviewCard(card.id);
    expect(page.overviewCards()).toHaveLength(0);

    page.addGpStaff();
    expect(page.gpStaff()).toHaveLength(1);
    page.removePerson('gpStaff', page.gpStaff()[0].id);
    expect(page.gpStaff()).toHaveLength(0);

    page.buildingsConfig.set({
      gram_panchayat_id: 'tenant-1',
      subdomain: 'tenant.smartgpo.in',
      visible: true,
      title: 'शासकीय इमारती',
      subtitle: '',
      villages: [],
    });
    page.addGovernmentVillage();
    const village = page.buildingsConfig()?.villages[0];
    expect(village?.villageName).toBe('');
    if (!village) throw new Error('Expected the new village to be created.');
    page.updateGovernmentVillage(village.id, { villageName: 'बौधनगर', settlementLabel: 'मुख्य गाव' });
    page.addGovernmentBuilding(village.id);
    const building = page.buildingsConfig()?.villages[0].buildings[0];
    if (!building) throw new Error('Expected the new building to be created.');
    page.updateGovernmentBuilding(village.id, building.id, { categoryBadge: 'शाळा', buildingName: 'जि. प. शाळा' });
    expect(page.buildingsConfig()?.villages[0].buildings[0]).toMatchObject({
      categoryBadge: 'शाळा',
      buildingName: 'जि. प. शाळा',
    });
    page.removeGovernmentVillage(village.id);
    expect(page.buildingsConfig()?.villages).toHaveLength(0);
  });

  it('limits operators to their assigned tenant websites', async () => {
    const tenants = [
      {
        id: 'tenant-1',
        slug: 'assigned',
        domain: 'assigned.smartgpo.in',
        name: { mr: 'Assigned', hi: 'Assigned', en: 'Assigned' },
        villageName: { mr: '', hi: '', en: '' },
      },
      {
        id: 'tenant-2',
        slug: 'other',
        domain: 'other.smartgpo.in',
        name: { mr: 'Other', hi: 'Other', en: 'Other' },
        villageName: { mr: '', hi: '', en: '' },
      },
    ];
    const assignedTenant = {
      id: 'tenant-1',
      slug: 'assigned',
      domain: 'assigned.smartgpo.in',
      name: { mr: 'Assigned', hi: 'Assigned', en: 'Assigned' },
      village_name: { mr: '', hi: '', en: '' },
    };

    await TestBed.configureTestingModule({
      imports: [WebsiteManagerPage],
      providers: [
        { provide: TenantContentService, useValue: { listTenants: () => of(tenants) } },
        { provide: WebsiteConfigService, useValue: { getWebsiteConfig: () => of(null) } },
        {
          provide: GpBuildingsService,
          useValue: {
            getPublicBuildingsBySubdomain: () => of({ config: null, fromCache: false }),
            saveBuildingsConfig: () => of({ published: true, localCached: true }),
            uploadBuildingPhoto: vi.fn(),
          },
        },
        {
          provide: LocalBusinessesService,
          useValue: {
            getAdminBusinesses: vi.fn().mockResolvedValue([]),
            saveBusiness: vi.fn(),
            deleteBusiness: vi.fn(),
          },
        },
        { provide: TenantMediaService, useValue: { uploadImage: vi.fn() } },
        {
          provide: AuthService,
          useValue: {
            user: signal(null),
            isSuperAdmin: signal(false),
            hasFullAdminAccess: signal(false),
            assignedTenants: signal([assignedTenant]),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WebsiteManagerPage);
    const page = fixture.componentInstance;
    fixture.detectChanges();

    expect(page.tenants().map((tenant) => tenant.slug)).toEqual(['assigned']);
    expect(page.selectedSlug()).toBe('assigned');
  });

  it('keeps all active tenant websites available to super admins', async () => {
    const tenants = [
      {
        id: 'tenant-1',
        slug: 'first',
        domain: 'first.smartgpo.in',
        name: { mr: 'First', hi: 'First', en: 'First' },
        villageName: { mr: '', hi: '', en: '' },
      },
      {
        id: 'tenant-2',
        slug: 'second',
        domain: 'second.smartgpo.in',
        name: { mr: 'Second', hi: 'Second', en: 'Second' },
        villageName: { mr: '', hi: '', en: '' },
      },
    ];

    await TestBed.configureTestingModule({
      imports: [WebsiteManagerPage],
      providers: [
        { provide: TenantContentService, useValue: { listTenants: () => of(tenants) } },
        { provide: WebsiteConfigService, useValue: { getWebsiteConfig: () => of(null) } },
        {
          provide: GpBuildingsService,
          useValue: {
            getPublicBuildingsBySubdomain: () => of({ config: null, fromCache: false }),
            saveBuildingsConfig: () => of({ published: true, localCached: true }),
            uploadBuildingPhoto: vi.fn(),
          },
        },
        {
          provide: LocalBusinessesService,
          useValue: {
            getAdminBusinesses: vi.fn().mockResolvedValue([]),
            saveBusiness: vi.fn(),
            deleteBusiness: vi.fn(),
          },
        },
        { provide: TenantMediaService, useValue: { uploadImage: vi.fn() } },
        {
          provide: AuthService,
          useValue: {
            user: signal(null),
            isSuperAdmin: signal(true),
            hasFullAdminAccess: signal(true),
            assignedTenants: signal([]),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WebsiteManagerPage);
    const page = fixture.componentInstance;
    fixture.detectChanges();

    expect(page.tenants().map((tenant) => tenant.slug)).toEqual(['first', 'second']);
  });
});
