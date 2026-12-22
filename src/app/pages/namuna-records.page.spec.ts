import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../core/auth.service';
import { GpStoreService } from '../core/gp-store.service';
import { GpAssessmentService } from '../services/gp-assessment.service';
import type { NamunaRecord } from '../services/gp-assessment.service';
import { TenantContentService } from '../services/tenant-content.service';

import { NamunaRecordsPage } from './namuna-records.page';

describe('NamunaRecordsPage tenant initialization', () => {
  afterEach(() => TestBed.resetTestingModule());

  const tenant = {
    id: 'tenant-id',
    slug: 'baudhnagar',
    domain: 'baudhnagar.smartgpo.in',
    name: { mr: 'ग्रामपंचायत', hi: 'ग्राम पंचायत', en: 'Gram Panchayat' },
    villageName: { mr: 'गाव', hi: 'गाँव', en: 'Village' },
  };

  it('loads once after the selected tenant scope becomes available', async () => {
    const scope = signal<{ gram_panchayat_id: string; subdomain: string } | null>(null);
    const loadNamuna = vi.fn().mockResolvedValue([]);
    TestBed.configureTestingModule({
      providers: [
        { provide: GpStoreService, useValue: { scope } },
        { provide: AuthService, useValue: { assignedTenants: signal([]), isSuperAdmin: signal(true) } },
        {
          provide: TenantContentService,
          useValue: {
            listTenants: () => of([tenant]),
          },
        },
        { provide: GpAssessmentService, useValue: { loadNamuna } },
      ],
    });
    TestBed.runInInjectionContext(() => new NamunaRecordsPage());

    expect(loadNamuna).not.toHaveBeenCalled();
    scope.set({ gram_panchayat_id: 'baudhnagar', subdomain: 'baudhnagar' });
    await vi.waitFor(() => expect(loadNamuna).toHaveBeenCalledOnce());
  });

  it('rolls back a failed toggle and shows a Marathi toast', async () => {
    const scope = signal<{ gram_panchayat_id: string; subdomain: string } | null>(null);
    const record: NamunaRecord = {
      namuna_code: '1',
      title_mr: 'नमुना १',
      title: 'Namuna 1',
      category: 'अभिलेख',
      status: 'pending',
      is_enabled: false,
      remarks: '',
      reference_pdf_url: null,
      reference_pdf_page: 4,
      file_urls: [],
      evidence_path: null,
      evidence_url: null,
    };
    const updateNamunaEnabled = vi.fn().mockRejectedValue(new Error('permission denied'));
    TestBed.configureTestingModule({
      providers: [
        { provide: GpStoreService, useValue: { scope } },
        { provide: AuthService, useValue: { assignedTenants: signal([]), isSuperAdmin: signal(true) } },
        { provide: TenantContentService, useValue: { listTenants: () => of([tenant]) } },
        {
          provide: GpAssessmentService,
          useValue: { loadNamuna: vi.fn().mockResolvedValue([record]), updateNamunaEnabled },
        },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new NamunaRecordsPage());
    scope.set({ gram_panchayat_id: 'baudhnagar', subdomain: 'baudhnagar' });
    await vi.waitFor(() => expect(page.records()).toHaveLength(1));
    const loadedRecord = page.records()[0];
    if (!loadedRecord) throw new Error('Expected seeded Namuna record');

    await page.toggleEnabled(loadedRecord, true);

    expect(updateNamunaEnabled).toHaveBeenCalledWith('tenant-id', '1', true, 'completed');
    expect(page.records()[0]?.is_enabled).toBe(false);
    expect(page.records()[0]?.status).toBe('pending');
    expect(page.toastMessage()).toContain('पूर्ववत');
    expect(page.toastColor()).toBe('danger');
  });

  it('maps fallback PDF pages by numeric Namuna order, not database string order', async () => {
    const scope = signal<{ gram_panchayat_id: string; subdomain: string } | null>(null);
    TestBed.configureTestingModule({
      providers: [
        { provide: GpStoreService, useValue: { scope } },
        { provide: AuthService, useValue: { assignedTenants: signal([]), isSuperAdmin: signal(true) } },
        { provide: TenantContentService, useValue: { listTenants: () => of([tenant]) } },
        { provide: GpAssessmentService, useValue: { loadNamuna: vi.fn().mockResolvedValue([]) } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new NamunaRecordsPage());
    const record = (namuna_code: string): NamunaRecord => ({
      namuna_code,
      title_mr: `नमुना ${namuna_code}`,
      title: `Namuna ${namuna_code}`,
      category: 'अभिलेख',
      status: 'pending',
      is_enabled: false,
      remarks: '',
      reference_pdf_url: null,
      reference_pdf_page: null,
      file_urls: [],
      evidence_path: null,
      evidence_url: null,
    });
    const records = [record('10'), record('2'), record('1')];
    page.records.set(records);

    expect(page.filteredRecords().map((item) => item.namuna_code)).toEqual(['1', '2', '10']);
    page.openPdfViewer(records[1]!);

    expect(page.pdfViewerHref()).toContain('/assets/docs/namuna-1-33.pdf#page=5');
  });

  it('counts a main Namuna complete only after all its sub-registers are completed', async () => {
    const scope = signal<{ gram_panchayat_id: string; subdomain: string } | null>(null);
    TestBed.configureTestingModule({
      providers: [
        { provide: GpStoreService, useValue: { scope } },
        { provide: AuthService, useValue: { assignedTenants: signal([]), isSuperAdmin: signal(true) } },
        { provide: TenantContentService, useValue: { listTenants: () => of([tenant]) } },
        { provide: GpAssessmentService, useValue: { loadNamuna: vi.fn().mockResolvedValue([]) } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new NamunaRecordsPage());
    const record = (namuna_code: string, status: NamunaRecord['status']): NamunaRecord => ({
      namuna_code,
      title_mr: `नमुना ${namuna_code}`,
      title: `Namuna ${namuna_code}`,
      category: 'अभिलेख',
      status,
      is_enabled: status === 'completed',
      remarks: '',
      reference_pdf_url: null,
      reference_pdf_page: null,
      file_urls: [],
      evidence_path: null,
      evidence_url: null,
    });
    page.records.set([record('6', 'completed'), record('6क', 'pending'), record('1', 'completed')]);

    expect(page.totalNamunaNumbers).toBe(33);
    expect(page.completedCount()).toBe(1);

    page.records.update((records) => records.map((item) => ({ ...item, status: 'completed' })));
    expect(page.completedCount()).toBe(2);
  });
});
