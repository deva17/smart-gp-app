import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { downloadOutline } from 'ionicons/icons';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';

import type { FundOpeningData, GpStoredRecord, TransactionData } from '../core/gp-store.service';
import { GpStoreService } from '../core/gp-store.service';
import { ReportExportService } from '../core/report-export.service';

interface WelfareReportRow {
  id: string;
  label: string;
  percentage: number;
  previousIncome: number | null;
  openingBalance: number | null;
  provision: number | null;
  totalAvailable: number | null;
  expenditure: number | null;
  spentPercent: number | null;
}

@Component({
  selector: 'app-welfare-funds-report-page',
  standalone: true,
  templateUrl: './welfare-funds-report.page.html',
  styleUrl: './welfare-funds-report.page.scss',
  imports: [FormsModule, IonButton, IonContent, IonIcon],
})
export class WelfareFundsReportPage {
  private readonly store = inject(GpStoreService);
  private readonly exporter = inject(ReportExportService);
  private readonly records = signal<GpStoredRecord[]>([]);

  readonly mode = signal<'month' | 'date'>('month');
  readonly selectedMonth = signal(this.currentMonth());
  readonly selectedDate = signal(this.currentDate());
  readonly statusMessage = signal('');
  readonly reportDate = computed(() =>
    this.mode() === 'month' ? this.getMonthEnd(this.selectedMonth()) : this.selectedDate(),
  );
  readonly financialYear = computed(() => this.getFinancialYear(this.reportDate()));
  readonly previousFinancialYear = computed(() => {
    const [start] = this.financialYear().split('-').map(Number);
    return `${start - 1}-${String(start).slice(-2)}`;
  });
  readonly rows = computed<WelfareReportRow[]>(() => [
    this.createRow('5-percent', '५% दिव्यांग', 5),
    this.createRow('10-percent', '१०% महिला व बालकल्याण', 10),
    this.createRow('15-percent', '१५% इतर मागासवर्गीय', 15),
  ]);
  readonly previousYearIncome = computed(() => {
    const [start] = this.previousFinancialYear().split('-').map(Number);
    const startDate = `${start}-04-01`;
    const endDate = `${start + 1}-03-31`;
    const incomes = this.records().filter(
      (record): record is GpStoredRecord & { collection: 'transactions'; data: TransactionData } =>
        record.collection === 'transactions' &&
        record.data.type === 'income' &&
        record.data.transactionAt.slice(0, 10) >= startDate &&
        record.data.transactionAt.slice(0, 10) <= endDate,
    );
    return incomes.length
      ? incomes.reduce(
          (sum, record) => sum + (record.data.action === 'reversal' ? -record.data.amount : record.data.amount),
          0,
        )
      : null;
  });

  constructor() {
    addIcons({ downloadOutline });
    effect(() => {
      this.store.scope();
      this.store.recordVersion();
      void this.loadRecords();
    });
  }

  money(value: number | null): string {
    return value === null ? '—' : new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value);
  }

  async downloadPdf(): Promise<void> {
    this.statusMessage.set('');
    try {
      await this.exporter.downloadPdf(this.buildPdf(), `welfare-funds-${this.reportDate()}`);
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'PDF तयार करता आला नाही.');
    }
  }

  async downloadWord(): Promise<void> {
    this.statusMessage.set('');
    try {
      await this.exporter.downloadWord(
        {
          title: '५%, १०%, १५% खर्च अहवाल',
          subtitle: `अहवाल दिनांक ${this.formatDate(this.reportDate())} · आर्थिक वर्ष ${this.financialYear()}`,
          headers: ['निधी', 'मागील वर्षाचे उत्पन्न', 'आरंभीची शिल्लक', 'चालू तरतूद', 'एकूण उपलब्ध', 'झालेला खर्च', 'खर्च %'],
          rows: this.rows().map((row) => [
            row.label,
            this.money(row.previousIncome),
            this.money(row.openingBalance),
            this.money(row.provision),
            this.money(row.totalAvailable),
            this.money(row.expenditure),
            row.spentPercent === null ? '—' : `${row.spentPercent}%`,
          ]),
          orientation: 'landscape',
        },
        `welfare-funds-${this.reportDate()}`,
      );
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'Word अहवाल तयार करता आला नाही.');
    }
  }

  formatDate(date: string): string {
    if (!date) {
      return '—';
    }
    const [year, month, day] = date.split('-');
    return `${day}/${month}/${year}`;
  }

  private createRow(id: string, label: string, percentage: number): WelfareReportRow {
    const openings = this.records().filter(
      (record): record is GpStoredRecord & { collection: 'fundOpenings'; data: FundOpeningData } =>
        record.collection === 'fundOpenings' && record.data.fundId === id && record.data.asOfDate <= this.reportDate(),
    );
    openings.sort(
      (left, right) =>
        left.data.asOfDate.localeCompare(right.data.asOfDate) || left.created_at.localeCompare(right.created_at),
    );
    const openingBalance = openings.at(-1)?.data.amount ?? null;

    const currentStart = this.financialYear().split('-')[0];
    const currentStartDate = `${currentStart}-04-01`;
    const transactions = this.records().filter(
      (record): record is GpStoredRecord & { collection: 'transactions'; data: TransactionData } =>
        record.collection === 'transactions' &&
        record.data.fundId === id &&
        record.data.type === 'expense' &&
        record.data.transactionAt.slice(0, 10) >= currentStartDate &&
        record.data.transactionAt.slice(0, 10) <= this.reportDate(),
    );
    const expenditure = transactions.length
      ? transactions.reduce(
          (sum, record) => sum + (record.data.action === 'reversal' ? -record.data.amount : record.data.amount),
          0,
        )
      : null;
    const previousIncome = this.previousYearIncome();
    const provision = previousIncome === null ? null : (previousIncome * percentage) / 100;
    const totalAvailable = openingBalance === null || provision === null ? null : openingBalance + provision;
    const spentPercent =
      totalAvailable !== null && totalAvailable > 0 && expenditure !== null
        ? Math.round((expenditure / totalAvailable) * 10000) / 100
        : null;
    return {
      id,
      label,
      percentage,
      previousIncome,
      openingBalance,
      provision,
      totalAvailable,
      expenditure,
      spentPercent,
    };
  }

  private getFinancialYear(date: string): string {
    const [year, month] = date.split('-').map(Number);
    const start = month >= 4 ? year : year - 1;
    return `${start}-${String(start + 1).slice(-2)}`;
  }

  private getMonthEnd(month: string): string {
    const [year, monthNumber] = month.split('-').map(Number);
    return year && monthNumber
      ? `${month}-${String(new Date(year, monthNumber, 0).getDate()).padStart(2, '0')}`
      : this.currentDate();
  }

  private currentMonth(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  private currentDate(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  private buildPdf(): TDocumentDefinitions {
    const cell = (value: string, bold = false): Content =>
      this.exporter.pdfText(value, { bold, fontSize: 8, alignment: 'center' });
    const headers = ['निधी', 'मागील वर्षाचे उत्पन्न', 'आरंभीची शिल्लक', 'चालू तरतूद', 'एकूण उपलब्ध', 'झालेला खर्च', 'खर्च %'];
    const body: Content[][] = [
      headers.map((header) => cell(header, true)),
      ...this.rows().map((row) =>
        [
          row.label,
          this.money(row.previousIncome),
          this.money(row.openingBalance),
          this.money(row.provision),
          this.money(row.totalAvailable),
          this.money(row.expenditure),
          row.spentPercent === null ? '—' : `${row.spentPercent}%`,
        ].map((value) => cell(value)),
      ),
    ];
    return {
      pageSize: 'A4',
      pageOrientation: 'landscape',
      pageMargins: [28, 32, 28, 32],
      defaultStyle: { font: 'Roboto', fontSize: 8 },
      content: [
        {
          ...this.exporter.pdfText('५%, १०%, १५% खर्च अहवाल', { bold: true, fontSize: 15, alignment: 'center' }),
          margin: [0, 0, 0, 6],
        },
        {
          ...this.exporter.pdfText(
            `आर्थिक वर्ष ${this.financialYear()} · अहवाल दिनांक ${this.formatDate(this.reportDate())}`,
            { alignment: 'center', fontSize: 10 },
          ),
          margin: [0, 0, 0, 14],
        },
        {
          table: { headerRows: 1, widths: ['*', 94, 82, 82, 82, 82, 58], body },
          layout: 'lightHorizontalLines',
        },
      ],
    };
  }

  private async loadRecords(): Promise<void> {
    try {
      this.records.set(await this.store.listRecords());
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'निधी अहवालासाठी नोंदी वाचता आल्या नाहीत.');
    }
  }
}
