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

  it('separates district administration from gram panchayat leadership and staff', async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    const fixture = TestBed.createComponent(CitizenPortalSectionsComponent);
    fixture.componentRef.setInput('content', MOCK_TENANT_CONFIGS[0].citizenPortal);
    fixture.detectChanges();

    const districtSection = fixture.nativeElement.querySelector('.district-administration-grid') as HTMLElement;
    const leadershipSection = fixture.nativeElement.querySelector('.panchayat-leader-list') as HTMLElement;
    const staffSection = fixture.nativeElement.querySelector('.staff-section') as HTMLElement;

    expect(districtSection.textContent).toContain('मुख्य कार्यकारी अधिकारी');
    expect(leadershipSection.textContent).not.toContain('मुख्य कार्यकारी अधिकारी');
    expect(fixture.nativeElement.textContent).toContain('जिल्हा व पंचायत समिती प्रशासन');
    expect(fixture.nativeElement.textContent).toContain('ग्रामपंचायत नेतृत्व');
    expect(staffSection.textContent).toContain('ग्रामपंचायत कर्मचारी');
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
