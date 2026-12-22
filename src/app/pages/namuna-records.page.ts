import { DOCUMENT } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import type { SafeResourceUrl } from '@angular/platform-browser';
import { IonContent, IonIcon, IonToast, IonToggle } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cloudUploadOutline, documentTextOutline, folderOpenOutline, searchOutline } from 'ionicons/icons';

import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth.service';
import { GpStoreService } from '../core/gp-store.service';
import { GpAssessmentService } from '../services/gp-assessment.service';
import type { NamunaRecord, NamunaStatus } from '../services/gp-assessment.service';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';

const CATEGORIES = ['लेखा', 'कर/वसुली', 'मालमत्ता/कामे', 'अभिलेख'];
const NAMUNA_CODE_COLLATOR = new Intl.Collator('mr', { numeric: true, sensitivity: 'base' });
const TOTAL_NAMUNA_NUMBERS = 33;

@Component({
  selector: 'app-namuna-records-page',
  standalone: true,
  templateUrl: './namuna-records.page.html',
  styleUrl: './namuna-records.page.scss',
  imports: [FormsModule, IonContent, IonIcon, IonToast, IonToggle],
})
export class NamunaRecordsPage {
  private readonly tenantContent = inject(TenantContentService);
  private readonly auth = inject(AuthService);
  private readonly store = inject(GpStoreService);
  private readonly assessments = inject(GpAssessmentService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  private readonly tenants = signal<TenantSummary[]>([]);
  private activeTenantId = '';
  private activeTenantSlug = '';
  private tenantLoadToken = 0;

  readonly categories = CATEGORIES;
  readonly categoryOptions = ['सर्व', ...CATEGORIES];
  readonly records = signal<NamunaRecord[]>([]);
  readonly loading = signal(true);
  readonly message = signal('');
  readonly toastMessage = signal('');
  readonly toastColor = signal<'success' | 'danger'>('success');
  readonly toastOpen = signal(false);
  readonly savingToggleCodes = signal<string[]>([]);
  readonly pdfRecord = signal<NamunaRecord | null>(null);
  readonly pdfViewerHref = signal('');
  readonly pdfViewerSrc = signal<SafeResourceUrl | null>(null);
  readonly search = signal('');
  readonly category = signal('सर्व');
  readonly filteredRecords = (): NamunaRecord[] => {
    const query = this.search().trim().toLocaleLowerCase();
    return this.records()
      .filter(
        (record) =>
          (this.category() === 'सर्व' || record.category === this.category()) &&
          (!query || `${record.namuna_code} ${record.title_mr} ${record.title}`.toLocaleLowerCase().includes(query)),
      )
      .sort((left, right) => NAMUNA_CODE_COLLATOR.compare(left.namuna_code, right.namuna_code));
  };
  readonly completedCount = (): number => {
    const groupedRecords = new Map<number, NamunaRecord[]>();
    for (const record of this.records()) {
      const number = Number.parseInt(record.namuna_code, 10);
      if (!Number.isInteger(number) || number < 1 || number > TOTAL_NAMUNA_NUMBERS) continue;
      const group = groupedRecords.get(number) ?? [];
      group.push(record);
      groupedRecords.set(number, group);
    }
    return [...groupedRecords.values()].filter((group) => group.every((record) => record.status === 'completed')).length;
  };
  readonly totalNamunaNumbers = TOTAL_NAMUNA_NUMBERS;

  constructor() {
    addIcons({ cloudUploadOutline, documentTextOutline, folderOpenOutline, searchOutline });
    effect(() => {
      const slug = this.store.scope()?.subdomain ?? '';
      const tenant = this.tenants().find((item) => item.slug === slug);
      if (tenant && tenant.id !== this.activeTenantId) void this.loadTenant(tenant);
    });
    this.tenantContent.listTenants().subscribe({
      next: (tenants) => {
        const assigned = new Set(this.auth.assignedTenants().map((tenant) => tenant.slug));
        this.tenants.set(this.auth.isSuperAdmin() ? tenants : tenants.filter((tenant) => assigned.has(tenant.slug)));
        if (!this.tenants().length) {
          this.loading.set(false);
          this.message.set('या खात्यासाठी ग्रामपंचायत उपलब्ध नाही.');
        } else if (!this.store.scope()?.subdomain) {
          this.loading.set(false);
          this.message.set('ग्रामपंचायत scope उपलब्ध होण्याची प्रतीक्षा आहे.');
        }
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.message.set(this.errorMessage(error));
      },
    });
  }

  selectCategory(category: string): void {
    this.category.set(category);
  }

  updateStatus(record: NamunaRecord, status: NamunaStatus): void {
    const updated = { ...record, status, is_enabled: status === 'completed' };
    this.replaceRecord(updated);
    void this.save(updated);
  }

  async save(record: NamunaRecord): Promise<void> {
    if (!this.activeTenantId) return;
    try {
      await this.assessments.saveNamuna(this.activeTenantId, record);
      this.message.set('नोंद जतन झाली.');
    } catch (error) {
      this.message.set(this.errorMessage(error));
      this.showToast('नोंद जतन करता आली नाही. कृपया पुन्हा प्रयत्न करा.', 'danger');
    }
  }

  async toggleEnabled(record: NamunaRecord, enabled: boolean): Promise<void> {
    if (!this.activeTenantId || this.savingToggleCodes().includes(record.namuna_code)) return;
    const previous = { is_enabled: record.is_enabled, status: record.status };
    const nextStatus: NamunaStatus = enabled ? 'completed' : record.status === 'completed' ? 'pending' : record.status;
    const updated = { ...record, is_enabled: enabled, status: nextStatus };
    this.replaceRecord(updated);
    this.savingToggleCodes.update((codes) => [...codes, record.namuna_code]);

    try {
      await this.assessments.updateNamunaEnabled(this.activeTenantId, record.namuna_code, enabled, nextStatus);
      this.showToast(enabled ? 'नमुना सक्रिय केला.' : 'नमुना बंद केला.', 'success');
    } catch (error) {
      this.replaceRecord({ ...record, ...previous });
      this.message.set(this.errorMessage(error));
      this.showToast('स्थिती जतन करता आली नाही. बदल पूर्ववत केला आहे.', 'danger');
    } finally {
      this.savingToggleCodes.update((codes) => codes.filter((code) => code !== record.namuna_code));
    }
  }

  async uploadEvidence(event: Event, record: NamunaRecord): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.activeTenantId) return;
    try {
      const uploaded = await this.assessments.uploadEvidence(this.activeTenantSlug, 'namuna', record.namuna_code, file);
      const updated = {
        ...record,
        evidence_path: uploaded.path,
        evidence_url: uploaded.url,
        file_urls: [...new Set([...record.file_urls, uploaded.url])],
      };
      this.replaceRecord(updated);
      await this.assessments.saveNamuna(this.activeTenantId, updated);
      this.message.set('फाईल अपलोड व नोंद जतन झाली.');
      this.showToast('फाईल अपलोड व नोंद जतन झाली.', 'success');
    } catch (error) {
      this.message.set(this.errorMessage(error));
      this.showToast('फाईल अपलोड करता आली नाही. कृपया पुन्हा प्रयत्न करा.', 'danger');
    } finally {
      input.value = '';
    }
  }

  hasUploadedPdf(record: NamunaRecord): boolean {
    return this.uploadedPdfUrl(record) !== null;
  }

  openPdfViewer(record: NamunaRecord): void {
    const uploadedPdf = this.uploadedPdfUrl(record);
    const referencePdf = this.resolvePdfUrl(record.reference_pdf_url ?? '');
    const page = this.referencePdfPage(record);
    const url = uploadedPdf ?? this.withPdfPage(referencePdf ?? '/assets/docs/namuna-1-33.pdf', page);

    this.pdfViewerHref.set(url);
    this.pdfViewerSrc.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
    this.pdfRecord.set(record);
  }

  closePdfViewer(): void {
    this.pdfRecord.set(null);
    this.pdfViewerHref.set('');
    this.pdfViewerSrc.set(null);
  }

  private replaceRecord(record: NamunaRecord): void {
    this.records.update((records) =>
      records.map((current) => (current.namuna_code === record.namuna_code ? record : current)),
    );
  }

  private uploadedPdfUrl(record: NamunaRecord): string | null {
    return (
      [...record.file_urls, record.evidence_url ?? '']
        .map((fileUrl) => this.resolvePdfUrl(fileUrl))
        .find((fileUrl): fileUrl is string => fileUrl !== null) ?? null
    );
  }

  private referencePdfPage(record: NamunaRecord): number {
    const storedPage = record.reference_pdf_page;
    if (storedPage !== null && storedPage >= 4 && storedPage <= 42) return storedPage;
    const index = [...this.records()]
      .sort((left, right) => NAMUNA_CODE_COLLATOR.compare(left.namuna_code, right.namuna_code))
      .findIndex((item) => item.namuna_code === record.namuna_code);
    return Math.max(4, Math.min(42, index + 4));
  }

  private resolvePdfUrl(value: string): string | null {
    if (!value) return null;
    try {
      const candidate = this.assessments.publicEvidenceUrl(value);
      const base = this.browserWindow?.location.origin ?? new URL(environment.supabaseUrl).origin;
      const url = new URL(candidate, base);
      const appOrigin = this.browserWindow?.location.origin;
      const supabaseOrigin = new URL(environment.supabaseUrl).origin;
      if (url.origin !== appOrigin && url.origin !== supabaseOrigin) return null;
      if (!url.pathname.toLocaleLowerCase().endsWith('.pdf')) return null;
      return url.href;
    } catch {
      return null;
    }
  }

  private withPdfPage(value: string, page: number): string {
    const base = this.browserWindow?.location.origin ?? new URL(environment.supabaseUrl).origin;
    const url = new URL(value, base);
    url.hash = `page=${page}`;
    return url.href;
  }

  private showToast(message: string, color: 'success' | 'danger'): void {
    this.toastMessage.set(message);
    this.toastColor.set(color);
    this.toastOpen.set(true);
  }

  private async loadTenant(tenant: TenantSummary): Promise<void> {
    if (!tenant.id) {
      this.message.set('ग्रामपंचायतचा database ID उपलब्ध नाही.');
      return;
    }
    const loadToken = ++this.tenantLoadToken;
    this.activeTenantId = tenant.id;
    this.activeTenantSlug = tenant.slug;
    this.loading.set(true);
    this.message.set('');
    try {
      const stored = await this.assessments.loadNamuna(tenant.id);
      if (loadToken !== this.tenantLoadToken) return;
      this.records.set(stored);
    } catch (error) {
      if (loadToken === this.tenantLoadToken) this.message.set(this.errorMessage(error));
    } finally {
      if (loadToken === this.tenantLoadToken) this.loading.set(false);
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'डेटा प्रक्रिया अयशस्वी झाली.';
  }
}
