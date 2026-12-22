import { DecimalPipe } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cloudUploadOutline, documentTextOutline, printOutline, trophyOutline } from 'ionicons/icons';

import { AuthService } from '../core/auth.service';
import { GpStoreService } from '../core/gp-store.service';
import { GpAssessmentService } from '../services/gp-assessment.service';
import type { MsprAssessment, MsprPopulationGroup, MsprStatus } from '../services/gp-assessment.service';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';

interface MsprPillar {
  code: string;
  title: string;
  points: number;
}

const PILLARS: MsprPillar[] = [
  { code: '1', title: 'सुशासन युक्त पंचायत', points: 15.5 },
  { code: '2', title: 'सक्षम पंचायत — स्वनिधी व लोकवर्गणी', points: 10.5 },
  { code: '3', title: 'जल समृद्ध, स्वच्छ व हरितगाव', points: 22.5 },
  { code: '4', title: 'VB G RAM G व इतर योजनांशी अभिसरण', points: 6 },
  { code: '5', title: 'गावपातळीवरील संस्था सक्षमीकरण', points: 15 },
  { code: '6', title: 'उपजीविका विकास, सामाजिक न्याय', points: 20 },
  { code: '7', title: 'लोकसहभाग व श्रमदान', points: 5.5 },
  { code: '8', title: 'नाविन्यपूर्ण व विशेष उपक्रम', points: 5 },
];

const POPULATION_GROUPS: MsprPopulationGroup[] = ['0-2000', '2001-5000', '5000+'];

@Component({
  selector: 'app-mspr-page',
  standalone: true,
  templateUrl: './mspr.page.html',
  styleUrl: './mspr.page.scss',
  imports: [DecimalPipe, FormsModule, RouterLink, IonContent, IonIcon],
})
export class MsprPage {
  private readonly tenantContent = inject(TenantContentService);
  private readonly auth = inject(AuthService);
  private readonly store = inject(GpStoreService);
  private readonly assessments = inject(GpAssessmentService);
  private readonly tenants = signal<TenantSummary[]>([]);
  private tenantId = '';
  private tenantSlug = '';
  private tenantLoadToken = 0;

  readonly pillars = PILLARS;
  readonly populationGroups = POPULATION_GROUPS;
  readonly selectedPillar = signal('1');
  readonly populationGroup = signal<MsprPopulationGroup>('0-2000');
  readonly rows = signal<MsprAssessment[]>([]);
  readonly loading = signal(true);
  readonly message = signal('');
  readonly activePillar = (): MsprPillar =>
    this.pillars.find((pillar) => pillar.code === this.selectedPillar()) ?? this.pillars[0];
  readonly score = (): number => this.rows().reduce((total, row) => total + Number(row.self_points || 0), 0);
  readonly completedCount = (): number => this.rows().filter((row) => row.status !== 'pending').length;
  readonly pendingEvidenceCount = (): number =>
    this.rows().filter((row) => row.status !== 'verified' && !row.evidence_path).length;
  readonly pillarItems = (): MsprAssessment[] => this.rows().filter((row) => row.item_code === this.selectedPillar());

  constructor() {
    addIcons({ cloudUploadOutline, documentTextOutline, printOutline, trophyOutline });
    effect(() => {
      const slug = this.store.scope()?.subdomain ?? '';
      const tenant = this.tenants().find((item) => item.slug === slug);
      if (tenant && tenant.id !== this.tenantId) void this.loadTenant(tenant);
    });
    this.tenantContent.listTenants().subscribe({
      next: (tenants) => {
        const assigned = new Set(this.auth.assignedTenants().map((tenant) => tenant.slug));
        this.tenants.set(this.auth.isSuperAdmin() ? tenants : tenants.filter((tenant) => assigned.has(tenant.slug)));
        if (!this.store.scope()?.subdomain && this.tenants()[0]) void this.loadTenant(this.tenants()[0]);
        if (!this.tenants().length) {
          this.loading.set(false);
          this.message.set('या खात्यासाठी ग्रामपंचायत उपलब्ध नाही.');
        }
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.message.set(this.errorMessage(error));
      },
    });
  }

  async save(row: MsprAssessment): Promise<void> {
    if (!this.tenantId) return;
    row.population_group = this.populationGroup();
    try {
      await this.assessments.saveMspr(this.tenantId, row);
      this.message.set('MSPR नोंद जतन झाली.');
      this.rows.update((rows) => [...rows]);
    } catch (error) {
      this.message.set(this.errorMessage(error));
    }
  }

  updateSelfPoints(row: MsprAssessment, value: string): void {
    const score = Number(value);
    if (!Number.isFinite(score) || score < 0 || score > row.max_points) {
      this.message.set(`स्वयं गुण ० ते ${row.max_points} दरम्यान असणे आवश्यक आहे.`);
      return;
    }
    row.self_points = score;
    this.rows.update((rows) => [...rows]);
    this.message.set('');
  }

  async uploadEvidence(event: Event, row: MsprAssessment): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.tenantId) return;
    try {
      const uploaded = await this.assessments.uploadEvidence(this.tenantSlug, 'mspr', row.item_code, file);
      row.evidence_path = uploaded.path;
      row.evidence_url = uploaded.url;
      await this.save(row);
      this.message.set('पुरावा अपलोड व नोंद जतन झाली.');
    } catch (error) {
      this.message.set(this.errorMessage(error));
    } finally {
      input.value = '';
    }
  }

  updateStatus(row: MsprAssessment, status: MsprStatus): void {
    row.status = status;
    this.rows.update((rows) => [...rows]);
    void this.save(row);
  }

  updatePopulationGroup(group: MsprPopulationGroup): void {
    this.populationGroup.set(group);
    for (const row of this.rows()) void this.save(row);
  }

  print(): void {
    window.print();
  }

  private async loadTenant(tenant: TenantSummary): Promise<void> {
    if (!tenant.id) {
      this.message.set('ग्रामपंचायतचा database ID उपलब्ध नाही.');
      return;
    }
    const loadToken = ++this.tenantLoadToken;
    this.tenantId = tenant.id;
    this.tenantSlug = tenant.slug;
    this.loading.set(true);
    this.message.set('');
    try {
      const stored = await this.assessments.loadMspr(tenant.id);
      if (loadToken !== this.tenantLoadToken) return;
      const storedByCode = new Map(stored.map((row) => [row.item_code, row]));
      const savedPopulation = stored.find((row) => POPULATION_GROUPS.includes(row.population_group));
      if (savedPopulation) this.populationGroup.set(savedPopulation.population_group);
      this.rows.set(
        this.pillars.map((pillar) => {
          const existing = storedByCode.get(pillar.code);
          return (
            existing ?? {
              item_code: pillar.code,
              title_mr: pillar.title,
              target_val: '',
              achieved_val: '',
              max_points: pillar.points,
              self_points: 0,
              status: 'pending',
              resolution_no: '',
              remarks: '',
              evidence_path: null,
              evidence_url: null,
              population_group: this.populationGroup(),
            }
          );
        }),
      );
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
