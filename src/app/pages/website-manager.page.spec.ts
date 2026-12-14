import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { WebsiteSection } from '../models/tenant-site-config';
import { AuthService } from '../services/auth.service';
import { TenantContentService } from '../services/tenant-content.service';
import { TenantMediaService } from '../services/tenant-media.service';
import { WebsiteConfigService } from '../services/website-config.service';

import { WebsiteManagerPage } from './website-manager.page';

describe('WebsiteManagerPage', () => {
  it('adds an unlimited number of banners and marks changed optional fields', async () => {
    await TestBed.configureTestingModule({
      imports: [WebsiteManagerPage],
      providers: [
        { provide: TenantContentService, useValue: { listTenants: () => of([]) } },
        { provide: WebsiteConfigService, useValue: { getWebsiteConfig: () => of(null) } },
        { provide: TenantMediaService, useValue: { uploadImage: vi.fn() } },
        { provide: AuthService, useValue: { user: signal(null) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WebsiteManagerPage);
    const page = fixture.componentInstance;
    fixture.detectChanges();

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
  });
});
