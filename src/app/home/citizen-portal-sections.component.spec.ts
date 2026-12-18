import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { MOCK_TENANT_CONFIGS } from '../data/mock-tenant-configs';

import { CitizenPortalSectionsComponent } from './citizen-portal-sections.component';

describe('CitizenPortalSectionsComponent', () => {
  it('starts with eight certificate cards and expands to all ten', async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    const fixture = TestBed.createComponent(CitizenPortalSectionsComponent);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('content', MOCK_TENANT_CONFIGS[0].citizenPortal);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.certificate-card')).toHaveLength(8);

    component.showAllCertificates.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.certificate-card')).toHaveLength(10);
  }, 20000);

  it('filters certificate services by the portal search query', async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    const fixture = TestBed.createComponent(CitizenPortalSectionsComponent);
    const services = MOCK_TENANT_CONFIGS[0].citizenPortal;
    fixture.componentRef.setInput('content', services);
    fixture.componentRef.setInput('searchQuery', services.certificateServices[0].title);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.certificate-card')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.certificate-title').textContent).toContain(
      services.certificateServices[0].title,
    );
  }, 20000);

  it('shows the sample application status and placeholder tax amounts', async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    const fixture = TestBed.createComponent(CitizenPortalSectionsComponent);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('content', MOCK_TENANT_CONFIGS[0].citizenPortal);
    fixture.detectChanges();

    component.showSampleApplication();
    component.propertyId.set('GP-DEMO-01');
    component.checkPropertyTax();
    fixture.detectChanges();

    expect(component.applicationResult()?.label).toBe('कागदपत्रांची पडताळणी सुरू');
    expect(component.propertyTaxResult()?.houseTax).toBe('—');
    expect(component.propertyTaxResult()?.waterTax).toBe('—');
    expect(fixture.nativeElement.querySelector('.status-result')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.tax-result')).not.toBeNull();
  }, 20000);

  it('opens the selected certificate in the details sheet', async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    const fixture = TestBed.createComponent(CitizenPortalSectionsComponent);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('content', MOCK_TENANT_CONFIGS[0].citizenPortal);
    fixture.detectChanges();

    const certificate = MOCK_TENANT_CONFIGS[0].citizenPortal.certificateServices[0];
    component.openCertificate(certificate);

    expect(component.certificateModalOpen()).toBe(true);
    expect(component.selectedCertificate()?.title).toBe('जन्म दाखला');
  }, 20000);

  it('renders only local officials and staff in the responsive leadership card grid', async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    const fixture = TestBed.createComponent(CitizenPortalSectionsComponent);
    const portalContent = MOCK_TENANT_CONFIGS[0].citizenPortal;
    const content = {
      ...portalContent,
      panchayatOfficials: portalContent.panchayatOfficials.map((profile, index) =>
        index === 0 ? { ...profile, phone: '+91 9876543210' } : profile,
      ),
    };
    fixture.componentRef.setInput('content', content);
    fixture.componentRef.setInput('tenantName', 'ग्रामपंचायत बौद्धनगर');
    fixture.componentRef.setInput('taluka', 'सडक अर्जुनी');
    fixture.componentRef.setInput('district', 'गोंदिया');
    fixture.detectChanges();

    const districtSection = fixture.nativeElement.querySelector('.district-administration-grid') as HTMLElement;
    const leadershipSection = fixture.nativeElement.querySelector('.leadership-card-grid') as HTMLElement;
    const leadershipCards = leadershipSection.querySelectorAll('.leadership-card');

    expect(districtSection.textContent).toContain('मुख्य कार्यकारी अधिकारी');
    expect(leadershipSection.textContent).not.toContain('मुख्य कार्यकारी अधिकारी');
    expect(leadershipCards).toHaveLength(content.panchayatOfficials.length + content.staff.length);
    expect(leadershipSection.querySelector('.role-sarpanch')).not.toBeNull();
    expect(leadershipSection.querySelector('.role-deputy')).not.toBeNull();
    expect(leadershipSection.querySelector('.role-officer')).not.toBeNull();
    expect(leadershipSection.textContent).toContain('ग्रामपंचायत बौद्धनगर');
    expect(leadershipSection.querySelector('a[href="tel:+919876543210"]')).not.toBeNull();
    expect(leadershipSection.querySelector('.leadership-avatar-fallback')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('सरपंच व ग्रामपंचायत पदाधिकारी');
    expect(fixture.nativeElement.textContent).toContain('ग्रामपंचायत बौद्धनगर · ता. सडक अर्जुनी · जि. गोंदिया');
    expect(fixture.nativeElement.textContent).toContain('जिल्हा व पंचायत समिती प्रशासन');
  }, 20000);

  it('does not make malformed or incomplete phone values clickable', async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    const fixture = TestBed.createComponent(CitizenPortalSectionsComponent);
    const portalContent = MOCK_TENANT_CONFIGS[0].citizenPortal;
    fixture.componentRef.setInput('content', {
      ...portalContent,
      panchayatOfficials: [{ ...portalContent.panchayatOfficials[0], phone: '123abc' }],
      staff: [],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.leadership-phone-pill[href]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.leadership-phone-pill.is-empty')?.textContent.trim()).toBe('—');
  }, 20000);

  it('shows a toast when a contact number is not configured', async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    const fixture = TestBed.createComponent(CitizenPortalSectionsComponent);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('content', MOCK_TENANT_CONFIGS[0].citizenPortal);
    fixture.detectChanges();

    component.contactUnavailable(MOCK_TENANT_CONFIGS[0].citizenPortal.panchayatOfficials[0]);

    expect(component.toastOpen()).toBe(true);
    expect(component.toastMessage()).toBe('संपर्क क्रमांक उपलब्ध नाही (—)');
  }, 20000);
});
