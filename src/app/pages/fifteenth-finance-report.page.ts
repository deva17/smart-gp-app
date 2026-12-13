import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { downloadOutline, saveOutline } from 'ionicons/icons';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';

import type { FinanceReportData, GpStoredRecord } from '../core/gp-store.service';
import { GpStoreService } from '../core/gp-store.service';
import { ReportExportService } from '../core/report-export.service';

interface FinanceYearRow {
  year: string;
  bound: number | null;
  unbound: number | null;
  grantTotal: number | null;
  interest: number | null;
  additions: number | null;
  asskPayment: number | null;
  otherPayment: number | null;
  expenditure: number | null;
  closing: number | null;
  spentPercent: number | null;
}

@Component({
  selector: 'app-fifteenth-finance-report-page',
  standalone: true,
  templateUrl: './fifteenth-finance-report.page.html',
  styleUrl: './fifteenth-finance-report.page.scss',
  imports: [FormsModule, IonButton, IonContent, IonIcon],
})
export class FifteenthFinanceReportPage {
  private readonly store = inject(GpStoreService);
  private readonly exporter = inject(ReportExportService);
  private readonly records = signal<GpStoredRecord[]>([]);

  readonly years = Array.from({ length: 7 }, (_, index) => {
    const start = 2020 + index;
    return `${start}-${String(start + 1).slice(-2)}`;
  });
  readonly selectedYear = signal(this.currentFinancialYear());
  readonly statusMessage = signal('');
  readonly isSaving = signal(false);
  readonly rows = computed(() => this.years.map((year) => this.rowForYear(year)));

  boundGrant = '';
  unboundGrant = '';
  interestReceived = '';
  asskPayment = '';
  otherPayment = '';

  constructor() {
    addIcons({ downloadOutline, saveOutline });
    effect(() => {
      this.store.scope();
      this.store.recordVersion();
      void this.loadRecords();
    });
    effect(() => {
      const current = this.records()
        .filter(
          (record): record is GpStoredRecord & { collection: 'financeReports'; data: FinanceReportData } =>
            record.collection === 'financeReports' && record.data.financialYear === this.selectedYear(),
        )
        .sort((left, right) => left.created_at.localeCompare(right.created_at))
        .at(-1);
      this.boundGrant = current ? String(current.data.boundGrant) : '';
      this.unboundGrant = current ? String(current.data.unboundGrant) : '';
      this.interestReceived = current ? String(current.data.interestReceived) : '';
      this.asskPayment = current ? String(current.data.asskPayment) : '';
      this.otherPayment = current ? String(current.data.otherPayment) : '';
    });
  }

  async saveYear(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const values = [this.boundGrant, this.unboundGrant, this.interestReceived, this.asskPayment, this.otherPayment];
    if (values.some((value) => !value.trim() || !Number.isFinite(Number(value)) || Number(value) < 0)) {
      this.statusMessage.set('सर्व रक्कमा शून्य किंवा त्यापेक्षा जास्त भराव्यात.');
      return;
    }

    this.isSaving.set(true);
    this.statusMessage.set('');
    try {
      await this.store.addRecord({
        collection: 'financeReports',
        data: {
          financialYear: this.selectedYear(),
          boundGrant: Number(this.boundGrant),
          unboundGrant: Number(this.unboundGrant),
          interestReceived: Number(this.interestReceived),
          asskPayment: Number(this.asskPayment),
          otherPayment: Number(this.otherPayment),
        },
      });
      this.statusMessage.set('१५ वा वित्त निधी अहवाल नोंद जतन झाली.');
      await this.loadRecords();
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'अहवालाची नोंद जतन करता आली नाही.');
    } finally {
      this.isSaving.set(false);
    }
  }

  money(value: number | null): string {
    return value === null ? '—' : new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value);
  }

  async downloadPdf(): Promise<void> {
    this.statusMessage.set('');
    try {
      await this.exporter.downloadPdf(this.buildPdf(), '15th-finance-report');
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'PDF तयार करता आला नाही.');
    }
  }

  async downloadWord(): Promise<void> {
    this.statusMessage.set('');
    try {
      await this.exporter.downloadWord(
        {
          title: '१५ वा वित्त निधी अहवाल',
          headers: [
            'आर्थिक वर्ष',
            'बंधित निधी',
            'अबंधित निधी',
            'एकूण निधी',
            'प्राप्त व्याज',
            'एकूण बेरीज',
            'Assk Payment',
            'Other Payment',
            'एकूण खर्च',
            'अखेरची शिल्लक',
            'खर्च %',
          ],
          rows: this.rows().map((row) => [
            row.year,
            this.money(row.bound),
            this.money(row.unbound),
            this.money(row.grantTotal),
            this.money(row.interest),
            this.money(row.additions),
            this.money(row.asskPayment),
            this.money(row.otherPayment),
            this.money(row.expenditure),
            this.money(row.closing),
            row.spentPercent === null ? '—' : `${row.spentPercent}%`,
          ]),
          orientation: 'landscape',
        },
        '15th-finance-report',
      );
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'Word अहवाल तयार करता आला नाही.');
    }
  }

  private rowForYear(year: string): FinanceYearRow {
    const latest = this.records()
      .filter(
        (record): record is GpStoredRecord & { collection: 'financeReports'; data: FinanceReportData } =>
          record.collection === 'financeReports' && record.data.financialYear === year,
      )
      .sort((left, right) => left.created_at.localeCompare(right.created_at))
      .at(-1);
    if (!latest || latest.collection !== 'financeReports') {
      return {
        year,
        bound: null,
        unbound: null,
        grantTotal: null,
        interest: null,
        additions: null,
        asskPayment: null,
        otherPayment: null,
        expenditure: null,
        closing: null,
        spentPercent: null,
      };
    }

    const data = latest.data;
    const grantTotal = data.boundGrant + data.unboundGrant;
    const additions = grantTotal + data.interestReceived;
    const expenditure = data.asskPayment + data.otherPayment;
    return {
      year,
      bound: data.boundGrant,
      unbound: data.unboundGrant,
      grantTotal,
      interest: data.interestReceived,
      additions,
      asskPayment: data.asskPayment,
      otherPayment: data.otherPayment,
      expenditure,
      closing: additions - expenditure,
      spentPercent: additions > 0 ? Math.round((expenditure / additions) * 10000) / 100 : null,
    };
  }

  private currentFinancialYear(): string {
    const now = new Date();
    const start = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    return `${start}-${String(start + 1).slice(-2)}`;
  }

  private buildPdf(): TDocumentDefinitions {
    const cell = (value: string, bold = false): Content =>
      this.exporter.pdfText(value, { bold, fontSize: 7, alignment: 'center' });
    const headers = [
      'आर्थिक वर्ष',
      'बंधित निधी',
      'अबंधित निधी',
      'एकूण निधी',
      'प्राप्त व्याज',
      'एकूण बेरीज',
      'Assk Payment',
      'Other Payment',
      'एकूण खर्च',
      'अखेरची शिल्लक',
      'खर्च %',
    ];
    const body: Content[][] = [
      headers.map((header) => cell(header, true)),
      ...this.rows().map((row) =>
        [
          row.year,
          this.money(row.bound),
          this.money(row.unbound),
          this.money(row.grantTotal),
          this.money(row.interest),
          this.money(row.additions),
          this.money(row.asskPayment),
          this.money(row.otherPayment),
          this.money(row.expenditure),
          this.money(row.closing),
          row.spentPercent === null ? '—' : `${row.spentPercent}%`,
        ].map((value) => cell(value)),
      ),
    ];
    return {
      pageSize: 'A4',
      pageOrientation: 'landscape',
      pageMargins: [22, 30, 22, 30],
      defaultStyle: { font: 'Roboto', fontSize: 7 },
      content: [
        {
          ...this.exporter.pdfText('१५ वा वित्त निधी अहवाल', { bold: true, fontSize: 15, alignment: 'center' }),
          margin: [0, 0, 0, 14],
        },
        {
          table: { headerRows: 1, widths: ['*', 58, 58, 58, 58, 58, 70, 70, 58, 64, 46], body },
          layout: 'lightHorizontalLines',
        },
      ],
    };
  }

  private async loadRecords(): Promise<void> {
    try {
      this.records.set(await this.store.listRecords());
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'वित्त निधीच्या नोंदी वाचता आल्या नाहीत.');
    }
  }
}
