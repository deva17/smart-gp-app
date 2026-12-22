import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GpAssessmentService } from './gp-assessment.service';
import type { MsprAssessment } from './gp-assessment.service';
import { SupabaseService } from './supabase.service';

describe('GpAssessmentService', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('maps the database Namuna columns into the page record shape', async () => {
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn().mockResolvedValue({
        data: [
          {
            namuna_code: '5क',
            title_mr: 'मराठी शीर्षक',
            title: 'Fallback title',
            category: 'अभिलेख',
            status: 'pending',
            is_enabled: false,
            remarks: '',
            reference_pdf_url: null,
            reference_pdf_page: 8,
            file_urls: ['/evidence.pdf'],
            evidence_path: null,
            evidence_url: '/evidence.pdf',
          },
          {
            namuna_code: '9क',
            title_mr: null,
            title: 'Fallback title',
            category: 'अभिलेख',
            status: 'pending',
            is_enabled: false,
            remarks: '',
            reference_pdf_url: null,
            reference_pdf_page: null,
            file_urls: null,
            evidence_path: null,
            evidence_url: null,
          },
        ],
        error: null,
      }),
    };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: { from } } }],
    });

    const rows = await TestBed.inject(GpAssessmentService).loadNamuna('tenant-id');

    expect(query.select).toHaveBeenCalledWith(
      'namuna_code, title_mr, title, category, status, is_enabled, remarks, reference_pdf_url, reference_pdf_page, file_urls, evidence_path, evidence_url',
    );
    expect(query.order).toHaveBeenCalledWith('namuna_code');
    expect(rows).toEqual([
      {
        namuna_code: '5क',
        title_mr: 'मराठी शीर्षक',
        title: 'Fallback title',
        category: 'अभिलेख',
        status: 'pending',
        is_enabled: false,
        remarks: '',
        reference_pdf_url: null,
        reference_pdf_page: 8,
        file_urls: ['/evidence.pdf'],
        evidence_path: null,
        evidence_url: '/evidence.pdf',
      },
      {
        namuna_code: '9क',
        title_mr: 'Fallback title',
        title: 'Fallback title',
        category: 'अभिलेख',
        status: 'pending',
        is_enabled: false,
        remarks: '',
        reference_pdf_url: null,
        reference_pdf_page: null,
        file_urls: [],
        evidence_path: null,
        evidence_url: null,
      },
    ]);
  });

  it('writes the Namuna identifiers and titles to their database column names', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn().mockReturnValue({ upsert });
    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: { from } } }],
    });
    const record = {
      namuna_code: '5क',
      title_mr: 'दप्तर शीर्षक',
      title: 'दप्तर शीर्षक',
      category: 'अभिलेख',
      status: 'pending' as const,
      is_enabled: false,
      remarks: '',
      reference_pdf_url: null,
      reference_pdf_page: 8,
      file_urls: [],
      evidence_path: null,
      evidence_url: null,
    };

    await TestBed.inject(GpAssessmentService).saveNamuna('tenant-id', record);

    expect(from).toHaveBeenCalledWith('gp_namuna_records');
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        tenant_id: 'tenant-id',
        namuna_code: '5क',
        title_mr: 'दप्तर शीर्षक',
        title: 'दप्तर शीर्षक',
      }),
      { onConflict: 'tenant_id,namuna_code' },
    );
  });

  it('updates only the selected tenant Namuna toggle fields', async () => {
    const query = {
      update: vi.fn(),
      eq: vi.fn(),
      select: vi.fn(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { namuna_code: '5क' }, error: null }),
    };
    query.update.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.select.mockReturnValue(query);
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: { from } } }],
    });

    await TestBed.inject(GpAssessmentService).updateNamunaEnabled('tenant-id', '5क', true, 'completed');

    expect(query.update).toHaveBeenCalledWith(
      expect.objectContaining({ is_enabled: true, status: 'completed', updated_at: expect.any(String) }),
    );
    expect(query.eq).toHaveBeenNthCalledWith(1, 'tenant_id', 'tenant-id');
    expect(query.eq).toHaveBeenNthCalledWith(2, 'namuna_code', '5क');
    expect(query.select).toHaveBeenCalledWith('namuna_code');
  });

  it.each([-0.5, 1.5, Number.NaN])('rejects invalid self-scores (%s) before persistence', async (selfPoints) => {
    const from = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: { from } } }],
    });
    const service = TestBed.inject(GpAssessmentService);
    const assessment: MsprAssessment = {
      item_code: '1.1',
      title_mr: 'निकष',
      target_val: '',
      achieved_val: '',
      max_points: 1,
      self_points: selfPoints,
      status: 'pending',
      resolution_no: '',
      remarks: '',
      evidence_path: null,
      evidence_url: null,
      population_group: '0-2000',
    };

    await expect(service.saveMspr('tenant-id', assessment)).rejects.toThrow();
    expect(from).not.toHaveBeenCalled();
  });
});
