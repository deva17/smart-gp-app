import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { downloadOutline, receiptOutline } from 'ionicons/icons';
import type { TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';

import type { GpStoredRecord, Namuna8Data, TaxCategoryId, TaxPaymentData } from '../core/gp-store.service';
import { GpStoreService } from '../core/gp-store.service';
import { ReportExportService } from '../core/report-export.service';
import { TenantContentService } from '../services/tenant-content.service';

type PropertyRecord = GpStoredRecord & { collection: 'namuna8'; data: Namuna8Data };
type PaymentRecord = GpStoredRecord & { collection: 'taxPayments'; data: TaxPaymentData };

interface CategoryReportRow {
  id: TaxCategoryId;
  label: string;
  demandPrevious: number | null;
  demandCurrent: number | null;
  collectionPrevious: number | null;
  collectionCurrent: number | null;
}

interface GroupReport {
  label: string;
  rows: CategoryReportRow[];
  total: CategoryReportRow;
}

const TAX_CATEGORIES: { id: TaxCategoryId; label: string }[] = [
  { id: 'building', label: 'इमारत कर' },
  { id: 'lighting', label: 'दिवाबत्ती कर' },
  { id: 'health', label: 'आरोग्य कर' },
  { id: 'public-water', label: 'सार्वजनिक पाणी कर' },
  { id: 'special-water', label: 'विशेष पाणी कर' },
];

@Component({
  selector: 'app-tax-demand-report-page',
  standalone: true,
  templateUrl: './tax-demand-report.page.html',
  styleUrl: './tax-demand-report.page.scss',
  imports: [FormsModule, IonButton, IonContent, IonIcon],
})
export class TaxDemandReportPage {
  private readonly store = inject(GpStoreService);
  private readonly tenantContent = inject(TenantContentService);
  private readonly exporter = inject(ReportExportService);
  private readonly records = signal<GpStoredRecord[]>([]);

  readonly mode = signal<'month' | 'date'>('month');
  readonly selectedMonth = signal(this.currentMonth());
  readonly selectedDate = signal(this.currentDate());
  readonly gpName = signal('—');
  readonly statusMessage = signal('');
  readonly isLoading = signal(true);
  readonly categories = TAX_CATEGORIES;
  readonly endDate = computed(() =>
    this.mode() === 'month' ? this.getMonthEnd(this.selectedMonth()) : this.selectedDate(),
  );
  readonly monthLabel = computed(() => {
    const [year, month] = this.selectedMonth().split('-').map(Number);
    if (!year || !month) {
      return '—';
    }
    return new Intl.DateTimeFormat('mr-IN', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 2));
  });
  readonly reportHeading = computed(() =>
    this.mode() === 'month'
      ? `माहे :- ${this.monthLabel()} अखेर`
      : `माहे :- ${this.monthLabelForDate()} (दिनांक ${this.formatDate(this.endDate())} पर्यंत)`,
  );
  readonly properties = computed(() =>
    this.records().filter(
      (record): record is PropertyRecord =>
        record.collection === 'namuna8' && record.created_at.slice(0, 10) <= this.endDate(),
    ),
  );
  readonly payments = computed(() => {
    const propertyIds = new Set(this.properties().map((property) => property.client_tx_id));
    return this.records().filter(
      (record): record is PaymentRecord =>
        record.collection === 'taxPayments' &&
        propertyIds.has(record.data.propertyClientTxId) &&
        record.data.paidAt.slice(0, 10) <= this.endDate(),
    );
  });
  readonly groups = computed<GroupReport[]>(() => {
    const rows = this.categories.map((category) => this.categoryRow(category.id, category.label));
    return [
      { label: 'गट अ', rows: rows.slice(0, 3), total: this.sumRows('एकूण', rows.slice(0, 3)) },
      { label: 'गट ब', rows: rows.slice(3), total: this.sumRows('एकूण', rows.slice(3)) },
    ];
  });
  readonly overall = computed(() => ({
    demandPrevious: this.properties().reduce((sum, record) => sum + record.data.previousArrears, 0),
    demandCurrent: this.properties().reduce((sum, record) => sum + record.data.currentDemand, 0),
    collectionPrevious: this.payments().reduce((sum, record) => sum + record.data.previousArrearsPaid, 0),
    collectionCurrent: this.payments().reduce((sum, record) => sum + record.data.currentDemandPaid, 0),
  }));
  readonly overallPercent = computed(() =>
    this.percent(
      this.overall().collectionPrevious + this.overall().collectionCurrent,
      this.overall().demandPrevious + this.overall().demandCurrent,
    ),
  );

  constructor() {
    addIcons({ downloadOutline, receiptOutline });
    effect(() => {
      this.store.scope();
      this.store.recordVersion();
      void this.loadRecords();
    });
    effect(() => {
      const slug = this.store.scope()?.subdomain;
      if (slug) {
        this.tenantContent.getTenantConfig(slug).subscribe({
          next: (config) => this.gpName.set(config?.villageName.mr || config?.name.mr || '—'),
        });
      }
    });
  }

  money(value: number | null): string {
    return value === null ? '—' : new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value);
  }

  rowTotal(previous: number | null, current: number | null): number | null {
    return previous === null || current === null ? null : previous + current;
  }

  rowPercent(row: CategoryReportRow): number | null {
    const demand = this.rowTotal(row.demandPrevious, row.demandCurrent);
    const collection = this.rowTotal(row.collectionPrevious, row.collectionCurrent);
    return demand === null || collection === null ? null : this.percent(collection, demand);
  }

  groupPercent(group: GroupReport): number | null {
    return this.rowPercent(group.total);
  }

  formatDate(date: string): string {
    if (!date) {
      return '—';
    }
    const [year, month, day] = date.slice(0, 10).split('-');
    return `${day}/${month}/${year}`;
  }

  async downloadPdf(): Promise<void> {
    this.statusMessage.set('');
    try {
      await this.exporter.downloadPdf(this.buildPdf(), `kar-demand-${this.endDate()}`);
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'PDF तयार करता आला नाही.');
    }
  }

  async downloadWord(): Promise<void> {
    this.statusMessage.set('');
    try {
      const rows = this.groups().flatMap((group) => [
        [group.label, '', '', '', '', '', '', '', ''],
        ...group.rows.map((row) => this.wordRow(row)),
        this.wordRow(group.total),
      ]);
      rows.push(
        this.wordRow({
          id: 'building',
          label: 'एकूण मागणी व वसुली',
          demandPrevious: this.overall().demandPrevious,
          demandCurrent: this.overall().demandCurrent,
          collectionPrevious: this.overall().collectionPrevious,
          collectionCurrent: this.overall().collectionCurrent,
        }),
      );
      await this.exporter.downloadWord(
        {
          title: 'कर मागणी व वसुली अहवाल',
          subtitle: this.reportHeading(),
          headers: [
            'कराचा प्रकार',
            'मागील मागणी',
            'चालू मागणी',
            'एकूण मागणी',
            'मागील वसुली',
            'चालू वसुली',
            'एकूण वसुली',
            'वसुली %',
            'शेरा',
          ],
          rows,
          signatory: ['ग्रामपंचायत अधिकारी', `ग्रामपंचायत ${this.gpName()}`],
          orientation: 'landscape',
        },
        `kar-demand-${this.endDate()}`,
      );
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'Word अहवाल तयार करता आला नाही.');
    }
  }

  private categoryRow(id: TaxCategoryId, label: string): CategoryReportRow {
    const demands = this.properties()
      .map((property) => property.data.taxBreakdown?.[id])
      .filter((amount): amount is { previous: number; current: number } => amount !== undefined);
    const collections = this.payments().filter((payment) => payment.data.taxCategoryId === id);
    const hasDemand = demands.length > 0;
    const hasCollection = collections.length > 0;
    return {
      id,
      label,
      demandPrevious: hasDemand ? demands.reduce((sum, amount) => sum + amount.previous, 0) : null,
      demandCurrent: hasDemand ? demands.reduce((sum, amount) => sum + amount.current, 0) : null,
      collectionPrevious: hasCollection
        ? collections.reduce((sum, payment) => sum + payment.data.previousArrearsPaid, 0)
        : null,
      collectionCurrent: hasCollection
        ? collections.reduce((sum, payment) => sum + payment.data.currentDemandPaid, 0)
        : null,
    };
  }

  private sumRows(label: string, rows: CategoryReportRow[]): CategoryReportRow {
    const sum = (key: keyof CategoryReportRow): number | null =>
      rows.every((row) => row[key] !== null) ? rows.reduce((total, row) => total + Number(row[key]), 0) : null;
    return {
      id: rows[0]?.id ?? 'building',
      label,
      demandPrevious: sum('demandPrevious'),
      demandCurrent: sum('demandCurrent'),
      collectionPrevious: sum('collectionPrevious'),
      collectionCurrent: sum('collectionCurrent'),
    };
  }

  private percent(collection: number, demand: number): number | null {
    return demand > 0 ? Math.round((collection / demand) * 10000) / 100 : null;
  }

  private getMonthEnd(month: string): string {
    const [year, monthNumber] = month.split('-').map(Number);
    return year && monthNumber
      ? `${month}-${String(new Date(year, monthNumber, 0).getDate()).padStart(2, '0')}`
      : this.currentDate();
  }

  private monthLabelForDate(): string {
    if (!this.selectedDate()) {
      return '—';
    }
    const [year, month] = this.selectedDate().split('-').map(Number);
    return new Intl.DateTimeFormat('mr-IN', { month: 'long' }).format(new Date(year, month - 1, 2));
  }

  private currentMonth(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  private currentDate(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  private wordRow(row: CategoryReportRow): string[] {
    return [
      row.label,
      this.money(row.demandPrevious),
      this.money(row.demandCurrent),
      this.money(this.rowTotal(row.demandPrevious, row.demandCurrent)),
      this.money(row.collectionPrevious),
      this.money(row.collectionCurrent),
      this.money(this.rowTotal(row.collectionPrevious, row.collectionCurrent)),
      this.rowPercent(row) === null ? '—' : `${this.rowPercent(row)}%`,
      '',
    ];
  }

  private buildPdf(): TDocumentDefinitions {
    const text = (value: string, bold = false, alignment: 'left' | 'center' | 'right' = 'center') =>
      this.exporter.pdfText(value, { bold, alignment, fontSize: 8 });
    const cell = (value: string, bold = false): TableCell => text(value, bold);
    const header: TableCell[][] = [
      [
        { ...text('कराचा प्रकार', true), rowSpan: 2 },
        { ...text('मागणी', true), colSpan: 3 },
        {},
        {},
        { ...text('वसुली', true), colSpan: 3 },
        {},
        {},
        { ...text('वसुली शेकडा (%)', true), rowSpan: 2 },
        { ...text('शेरा', true), rowSpan: 2 },
      ],
      ['', 'मागील', 'चालू', 'एकूण', 'मागील', 'चालू', 'एकूण', '', ''].map((value) => cell(value, true)),
    ];
    const rows: TableCell[][] = [...header];
    for (const group of this.groups()) {
      rows.push([{ ...text(group.label, true), colSpan: 9 }, {}, {}, {}, {}, {}, {}, {}, {}]);
      rows.push(...group.rows.map((row) => this.pdfRow(row, cell)));
      rows.push(this.pdfRow(group.total, cell, true));
    }
    rows.push(
      this.pdfRow(
        {
          id: 'building',
          label: 'एकूण',
          demandPrevious: this.overall().demandPrevious,
          demandCurrent: this.overall().demandCurrent,
          collectionPrevious: this.overall().collectionPrevious,
          collectionCurrent: this.overall().collectionCurrent,
        },
        cell,
        true,
        this.overallPercent(),
      ),
    );

    return {
      pageSize: 'A4',
      pageOrientation: 'landscape',
      pageMargins: [28, 30, 28, 32],
      defaultStyle: { font: 'Roboto', fontSize: 8 },
      content: [
        {
          ...this.exporter.pdfText('कर मागणी व वसुली अहवाल', { bold: true, fontSize: 15, alignment: 'center' }),
          margin: [0, 0, 0, 5],
        },
        {
          ...this.exporter.pdfText(this.reportHeading(), { fontSize: 10, alignment: 'center' }),
          margin: [0, 0, 0, 14],
        },
        {
          table: {
            headerRows: 2,
            widths: ['*', 52, 52, 52, 52, 52, 52, 60, 55],
            body: rows,
          },
          layout: 'lightHorizontalLines',
        },
        {
          text: [
            this.exporter.pdfText('ग्रामपंचायत अधिकारी', { bold: true }),
            '\n',
            this.exporter.pdfText(`ग्रामपंचायत ${this.gpName()}`),
          ],
          alignment: 'right',
          margin: [0, 28, 32, 0],
        },
      ],
    };
  }

  private pdfRow(
    row: CategoryReportRow,
    cell: (value: string, bold?: boolean) => TableCell,
    bold = false,
    percent = this.rowPercent(row),
  ): TableCell[] {
    return [
      cell(row.label, bold),
      cell(this.money(row.demandPrevious), bold),
      cell(this.money(row.demandCurrent), bold),
      cell(this.money(this.rowTotal(row.demandPrevious, row.demandCurrent)), bold),
      cell(this.money(row.collectionPrevious), bold),
      cell(this.money(row.collectionCurrent), bold),
      cell(this.money(this.rowTotal(row.collectionPrevious, row.collectionCurrent)), bold),
      cell(percent === null ? '—' : `${percent}%`, bold),
      cell('—', bold),
    ];
  }

  private async loadRecords(): Promise<void> {
    this.isLoading.set(true);
    try {
      this.records.set(await this.store.listRecords());
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'कर अहवालासाठी नोंदी वाचता आल्या नाहीत.');
    } finally {
      this.isLoading.set(false);
    }
  }
}
