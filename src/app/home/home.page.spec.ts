import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { MOCK_TENANT_CONFIGS } from '../data/mock-tenant-configs';
import { TenantContentService } from '../services/tenant-content.service';

import { CitizenDashboardPage } from './home.page';

describe('CitizenDashboardPage', () => {
  let component: CitizenDashboardPage;
  let fixture: ComponentFixture<CitizenDashboardPage>;
  const tenantConfig = {
    ...MOCK_TENANT_CONFIGS[0],
    banner: {
      ...MOCK_TENANT_CONFIGS[0].banner,
      slides: [],
    },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        {
          provide: TenantContentService,
          useValue: { getTenantConfig: () => of(tenantConfig) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CitizenDashboardPage);
    component = fixture.componentInstance;
    component.tenantSlug = tenantConfig.slug;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the public navigation and disabled tabs on tenant landing pages', () => {
    fixture.componentRef.setInput('tenantLanding', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-tenant-banner-carousel')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.village-statistics')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.village-statistic-card')).toHaveLength(4);
    expect(fixture.nativeElement.querySelector('.dashboard-content')).toBeNull();
    expect(fixture.nativeElement.querySelector('.bottom-nav')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.bottom-nav button:disabled')).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('.site-navigation')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.admin-login')).not.toBeNull();
  });

  it('shows dashboard sections by default', () => {
    expect(fixture.nativeElement.querySelector('.dashboard-content')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.village-statistics')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.bottom-nav')).not.toBeNull();
  });
});
