import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { calendarOutline, downloadOutline, megaphoneOutline, saveOutline } from 'ionicons/icons';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';

import type { GpStoredRecord, ScheduleData, TourReportData } from '../core/gp-store.service';
import { GpStoreService } from '../core/gp-store.service';
import { ReportExportService } from '../core/report-export.service';
import { SupabaseService } from '../services/supabase.service';

type TourRecord = GpStoredRecord & { collection: 'tours'; data: TourReportData };
type ScheduleRecord = GpStoredRecord & { collection: 'schedules'; data: ScheduleData };

@Component({
  selector: 'app-tour-annual-schedule-page',
  standalone: true,
  templateUrl: './tour-annual-schedule.pages.html',
  styleUrl: './tour-annual-schedule.pages.scss',
  imports: [FormsModule, IonButton, IonContent, IonIcon],
})
export class TourAnnualSchedulePage {
  private readonly store = inject(GpStoreService);
  private readonly exporter = inject(ReportExportService);
  private readonly supabase = inject(SupabaseService);
  private readonly records = signal<GpStoredRecord[]>([]);

  readonly pageKind = input<'tour' | 'annual' | 'schedule'>('schedule');
  readonly pageTitle = input('ग्रामपंचायत वेळापत्रक');
  readonly selectedMonth = signal(this.currentMonth());
  readonly selectedYear = signal(this.currentFinancialYear());
  readonly statusMessage = signal('');
  readonly isSaving = signal(false);
  readonly tours = computed(() =>
    this.records()
      .filter(
        (record): record is TourRecord =>
          record.collection === 'tours' && record.data.visitedAt.slice(0, 7) === this.selectedMonth(),
      )
      .sort((left, right) => left.data.visitedAt.localeCompare(right.data.visitedAt)),
  );
  readonly schedules = computed(() =>
    this.records()
      .filter(
        (record): record is ScheduleRecord =>
          record.collection === 'schedules' && this.getFinancialYear(record.data.startsAt) === this.selectedYear(),
      )
      .sort((left, right) => left.data.startsAt.localeCompare(right.data.startsAt)),
  );

  visitedAt = this.currentDate();
  villageName = '';
  workDetails = '';
  meetingTitle = '';
  meetingDate = '';
  meetingDetails = '';

  constructor() {
    addIcons({ calendarOutline, downloadOutline, megaphoneOutline, saveOutline });
    effect(() => {
      this.store.scope();
      this.store.recordVersion();
      void this.loadRecords();
    });
  }

  async saveTour(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!this.villageName.trim() || !this.workDetails.trim()) {
      this.statusMessage.set('भेट दिलेले गाव आणि कामाचा तपशील भरा.');
      return;
    }

    this.isSaving.set(true);
    this.statusMessage.set('');
    try {
      await this.store.addRecord({
        collection: 'tours',
        data: {
          visitedAt: this.visitedAt,
          purpose: this.workDetails.trim(),
          notes: this.villageName.trim(),
        },
      });
      this.villageName = '';
      this.workDetails = '';
      this.statusMessage.set('दौरा नोंद जतन झाली.');
      await this.loadRecords();
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'दौरा नोंद जतन करता आली नाही.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async saveMeeting(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!this.meetingTitle.trim() || !this.meetingDate) {
      this.statusMessage.set('बैठकीचे नाव आणि तारीख भरणे आवश्यक आहे.');
      return;
    }

    this.isSaving.set(true);
    this.statusMessage.set('');
    try {
      await this.store.addRecord({
        collection: 'schedules',
        data: {
          title: this.meetingTitle.trim(),
          startsAt: new Date(this.meetingDate).toISOString(),
          notes: this.meetingDetails.trim() || undefined,
        },
      });
      this.meetingTitle = '';
      this.meetingDate = '';
      this.meetingDetails = '';
      this.statusMessage.set('बैठकीची तारीख जतन झाली.');
      await this.loadRecords();
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'बैठकीचे वेळापत्रक जतन करता आले नाही.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async publishNotice(record: ScheduleRecord): Promise<void> {
    const scope = this.store.scope();
    if (!scope) {
      this.statusMessage.set('सूचना प्रकाशित करण्यापूर्वी ग्रामपंचायत निवडा.');
      return;
    }

    this.statusMessage.set('');
    let remotePublished = false;
    try {
      const { error } = await this.supabase.client.functions.invoke('publish-public-notice', {
        body: {
          gram_panchayat_id: scope.gram_panchayat_id,
          subdomain: scope.subdomain,
          title: record.data.title,
          body: record.data.notes ?? '',
          publish_at: record.data.startsAt,
        },
      });
      if (error) {
        throw new Error(`सार्वजनिक सूचना प्रकाशित करता आली नाही: ${error.message}`);
      }
      remotePublished = true;

      const saved = await this.store.addRecord({
        collection: 'publicNotices',
        data: {
          title: record.data.title,
          body: record.data.notes ?? '',
          publishAt: record.data.startsAt,
          scheduleClientTxId: record.client_tx_id,
        },
      });
      await this.store.markRecordSynced(saved.client_tx_id);
      this.statusMessage.set(`“${record.data.title}” सार्वजनिक subdomain वर प्रकाशित झाली.`);
    } catch (error) {
      this.statusMessage.set(
        remotePublished
          ? 'सूचना सार्वजनिक झाली; मात्र स्थानिक प्रकाशन इतिहास जतन करता आला नाही.'
          : error instanceof Error
            ? error.message
            : 'सूचना प्रकाशित करता आली नाही. पुन्हा प्रयत्न करा.',
      );
    }
  }

  formatDate(date: string): string {
    if (!date) {
      return '—';
    }
    return new Intl.DateTimeFormat('mr-IN', { dateStyle: 'medium' }).format(new Date(date));
  }

  formatDateTime(date: string): string {
    return new Intl.DateTimeFormat('mr-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date));
  }

  async downloadPdf(): Promise<void> {
    this.statusMessage.set('');
    try {
      await this.exporter.downloadPdf(this.buildPdf(), `${this.pageKind()}-${this.selectedMonth()}`);
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'PDF तयार करता आला नाही.');
    }
  }

  async downloadWord(): Promise<void> {
    this.statusMessage.set('');
    try {
      const tourMode = this.pageKind() === 'tour';
      await this.exporter.downloadWord(
        {
          title: tourMode ? 'मासिक दैनंदिन दौरा अहवाल' : this.pageTitle(),
          subtitle: tourMode ? this.selectedMonth() : `आर्थिक वर्ष ${this.selectedYear()}`,
          headers: tourMode ? ['दिनांक', 'गाव / भेट ठिकाण', 'कामाचा तपशील'] : ['दिनांक व वेळ', 'सभा / बैठक', 'तपशील'],
          rows: tourMode
            ? this.tours().map((record) => [
                this.formatDate(record.data.visitedAt),
                record.data.notes ?? '—',
                record.data.purpose,
              ])
            : this.schedules().map((record) => [
                this.formatDateTime(record.data.startsAt),
                record.data.title,
                record.data.notes ?? '—',
              ]),
          orientation: 'landscape',
        },
        `${this.pageKind()}-${tourMode ? this.selectedMonth() : this.selectedYear()}`,
      );
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'Word अहवाल तयार करता आला नाही.');
    }
  }

  private currentDate(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  private currentMonth(): string {
    return this.currentDate().slice(0, 7);
  }

  private currentFinancialYear(): string {
    const now = new Date();
    const start = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    return `${start}-${String(start + 1).slice(-2)}`;
  }

  private getFinancialYear(date: string): string {
    const value = new Date(date);
    const start = value.getMonth() >= 3 ? value.getFullYear() : value.getFullYear() - 1;
    return `${start}-${String(start + 1).slice(-2)}`;
  }

  private buildPdf(): TDocumentDefinitions {
    const tourMode = this.pageKind() === 'tour';
    const headers = tourMode ? ['दिनांक', 'गाव / भेट ठिकाण', 'कामाचा तपशील'] : ['दिनांक व वेळ', 'सभा / बैठक', 'तपशील'];
    const dataRows = tourMode
      ? this.tours().map((record) => [
          this.formatDate(record.data.visitedAt),
          record.data.notes ?? '—',
          record.data.purpose,
        ])
      : this.schedules().map((record) => [
          this.formatDateTime(record.data.startsAt),
          record.data.title,
          record.data.notes ?? '—',
        ]);
    const cell = (value: string, bold = false): Content =>
      this.exporter.pdfText(value, { bold, fontSize: 9, alignment: 'center' });
    const body: Content[][] = [
      headers.map((header) => cell(header, true)),
      ...dataRows.map((row) => row.map((value) => cell(value))),
    ];
    return {
      pageSize: 'A4',
      pageOrientation: 'landscape',
      pageMargins: [30, 34, 30, 34],
      defaultStyle: { font: 'Roboto', fontSize: 9 },
      content: [
        {
          ...this.exporter.pdfText(tourMode ? 'मासिक दैनंदिन दौरा अहवाल' : this.pageTitle(), {
            bold: true,
            fontSize: 15,
            alignment: 'center',
          }),
          margin: [0, 0, 0, 7],
        },
        {
          ...this.exporter.pdfText(tourMode ? `महिना: ${this.selectedMonth()}` : `आर्थिक वर्ष: ${this.selectedYear()}`, {
            alignment: 'center',
            fontSize: 10,
          }),
          margin: [0, 0, 0, 14],
        },
        { table: { headerRows: 1, widths: ['auto', '*', '*'], body }, layout: 'lightHorizontalLines' },
      ],
    };
  }

  private async loadRecords(): Promise<void> {
    try {
      this.records.set(await this.store.listRecords());
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'दौरा किंवा वेळापत्रक नोंदी वाचता आल्या नाहीत.');
    }
  }
}
