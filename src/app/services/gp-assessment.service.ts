import { Injectable, inject } from '@angular/core';

import { SupabaseService } from './supabase.service';

export type NamunaStatus = 'pending' | 'in_progress' | 'completed';
export type MsprStatus = 'pending' | 'submitted' | 'verified';
export type MsprPopulationGroup = '0-2000' | '2001-5000' | '5000+';

export interface NamunaRecord {
  namuna_code: string;
  title_mr: string;
  title: string;
  category: string;
  status: NamunaStatus;
  is_enabled: boolean;
  remarks: string;
  reference_pdf_url: string | null;
  reference_pdf_page: number | null;
  file_urls: string[];
  evidence_path: string | null;
  evidence_url: string | null;
}

interface NamunaRecordRow {
  namuna_code: string;
  title_mr: string | null;
  title: string | null;
  category: string | null;
  status: NamunaStatus;
  is_enabled: boolean | null;
  remarks: string | null;
  reference_pdf_url: string | null;
  reference_pdf_page: number | null;
  file_urls: unknown;
  evidence_path: string | null;
  evidence_url: string | null;
}

export interface MsprAssessment {
  item_code: string;
  title_mr: string;
  target_val: string;
  achieved_val: string;
  max_points: number;
  self_points: number;
  status: MsprStatus;
  resolution_no: string;
  remarks: string;
  evidence_path: string | null;
  evidence_url: string | null;
  population_group: MsprPopulationGroup;
}

@Injectable({ providedIn: 'root' })
export class GpAssessmentService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly bucket = 'tenant-media';

  async loadNamuna(tenantId: string): Promise<NamunaRecord[]> {
    const { data, error } = await this.supabase
      .from('gp_namuna_records')
      .select(
        'namuna_code, title_mr, title, category, status, is_enabled, remarks, reference_pdf_url, reference_pdf_page, file_urls, evidence_path, evidence_url',
      )
      .eq('tenant_id', tenantId)
      .order('namuna_code');
    if (error) throw new Error(`नमुना नोंदी लोड करता आल्या नाहीत: ${this.errorMessage(error)}`);
    return ((data ?? []) as NamunaRecordRow[]).map((row) => ({
      namuna_code: row.namuna_code,
      title_mr: row.title_mr?.trim() || row.title?.trim() || `नमुना ${row.namuna_code} नोंदवही`,
      title: row.title?.trim() || row.title_mr?.trim() || `Namuna ${row.namuna_code}`,
      category: row.category ?? 'अभिलेख',
      status: row.status,
      is_enabled: row.is_enabled ?? row.status === 'completed',
      remarks: row.remarks ?? '',
      reference_pdf_url: row.reference_pdf_url,
      reference_pdf_page: row.reference_pdf_page,
      file_urls: Array.isArray(row.file_urls)
        ? row.file_urls.filter((url): url is string => typeof url === 'string')
        : [],
      evidence_path: row.evidence_path,
      evidence_url: row.evidence_url,
    }));
  }

  async saveNamuna(tenantId: string, record: NamunaRecord): Promise<void> {
    const { error } = await this.supabase.from('gp_namuna_records').upsert(
      {
        tenant_id: tenantId,
        ...record,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'tenant_id,namuna_code' },
    );
    if (error) throw new Error(`नमुना नोंद जतन करता आली नाही: ${this.errorMessage(error)}`);
  }

  async updateNamunaEnabled(
    tenantId: string,
    namunaCode: string,
    isEnabled: boolean,
    status: NamunaStatus,
  ): Promise<void> {
    const { data, error } = await this.supabase
      .from('gp_namuna_records')
      .update({ is_enabled: isEnabled, status, updated_at: new Date().toISOString() })
      .eq('tenant_id', tenantId)
      .eq('namuna_code', namunaCode)
      .select('namuna_code')
      .maybeSingle();
    if (error) throw new Error(`नमुना स्थिती जतन करता आली नाही: ${this.errorMessage(error)}`);
    if (!data) throw new Error('निवडलेली नमुना नोंद या ग्रामपंचायतीसाठी उपलब्ध नाही.');
  }

  publicEvidenceUrl(fileUrl: string): string {
    const trimmed = fileUrl.trim();
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) return trimmed;
    return this.supabase.storage.from(this.bucket).getPublicUrl(trimmed).data.publicUrl;
  }

  async loadMspr(tenantId: string): Promise<MsprAssessment[]> {
    const { data, error } = await this.supabase
      .from('gp_mspr_assessments')
      .select(
        'item_code, title_mr, target_val, achieved_val, max_points, self_points, status, resolution_no, remarks, evidence_path, evidence_url, population_group',
      )
      .eq('tenant_id', tenantId)
      .eq('campaign_year', '2026-27')
      .order('item_code');
    if (error) throw new Error(`MSPR नोंदी लोड करता आल्या नाहीत: ${this.errorMessage(error)}`);
    return (data ?? []) as MsprAssessment[];
  }

  async saveMspr(tenantId: string, assessment: MsprAssessment): Promise<void> {
    if (
      !Number.isFinite(assessment.self_points) ||
      assessment.self_points < 0 ||
      assessment.self_points > assessment.max_points
    ) {
      throw new Error(`स्वयं गुण ० ते ${assessment.max_points} दरम्यान असणे आवश्यक आहे.`);
    }

    const { error } = await this.supabase.from('gp_mspr_assessments').upsert(
      {
        tenant_id: tenantId,
        campaign_year: '2026-27',
        ...assessment,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'tenant_id,campaign_year,item_code' },
    );
    if (error) throw new Error(`MSPR नोंद जतन करता आली नाही: ${this.errorMessage(error)}`);
  }

  async uploadEvidence(
    tenantSlug: string,
    category: 'namuna' | 'mspr',
    code: string,
    file: File,
  ): Promise<{ path: string; url: string }> {
    const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/avif']);
    if (!allowedTypes.has(file.type)) {
      throw new Error('पुराव्यासाठी PDF, JPEG, PNG, WebP किंवा AVIF फाईल निवडा.');
    }
    if (file.size > 15 * 1024 * 1024) throw new Error('पुराव्याची फाईल १५ MB पेक्षा कमी असावी.');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tenantSlug)) {
      throw new Error('फाईल अपलोड करण्यासाठी वैध ग्रामपंचायत subdomain आवश्यक आहे.');
    }
    if (!code || code.includes('/') || code.includes('\\') || code.includes('%')) {
      throw new Error('पुरावा कोड अवैध आहे.');
    }

    const extension = file.type === 'application/pdf' ? 'pdf' : file.type.split('/')[1].replace('jpeg', 'jpg');
    const path = `${tenantSlug}/${category}/${code}/${crypto.randomUUID()}.${extension}`;
    const { error } = await this.supabase.storage.from(this.bucket).upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });
    if (error) throw new Error(`पुरावा अपलोड करता आला नाही: ${this.errorMessage(error)}`);

    const { data } = this.supabase.storage.from(this.bucket).getPublicUrl(path);
    if (!data.publicUrl) throw new Error('अपलोड केलेल्या पुराव्याची URL मिळाली नाही.');
    return { path, url: data.publicUrl };
  }

  private errorMessage(error: { message: string; code?: string; details?: string; hint?: string }): string {
    return [error.message, error.code, error.details, error.hint].filter(Boolean).join(' · ');
  }
}
