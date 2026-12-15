import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import { addIcons } from 'ionicons';
import { arrowUndoOutline, createOutline, downloadOutline, refreshOutline } from 'ionicons/icons';

import { AuthService } from '../core/auth.service';
import type { FundOpeningData, GpStoredRecord, TransactionData } from '../core/gp-store.service';
import { GpStoreService } from '../core/gp-store.service';
import { TenDayCashbookComponent } from './ten-day-cashbook.component';

interface FundOption {
  id: string;
  label: string;
}

@Component({
  selector: 'app-cashbook-page',
  standalone: true,
  templateUrl: './cashbook.page.html',
  styleUrl: './cashbook.page.scss',
  imports: [FormsModule, IonButton, IonContent, IonIcon, TenDayCashbookComponent],
})
export class CashbookPage {
  private readonly store = inject(GpStoreService);
  private readonly document = inject(DOCUMENT);
  readonly auth = inject(AuthService);
  private readonly records = signal<GpStoredRecord[]>([]);

  readonly pageTitle = input('जमा-खर्च / रोजकीर्द');
  readonly allFunds = input(false);
  readonly isSaving = signal(false);
  readonly statusMessage = signal('');
  readonly showOpeningForm = signal(false);
  readonly selectedFund = signal('gram-nidhi');
  readonly selectedMonth = signal(new Date().toISOString().slice(0, 7));
  readonly entryType = signal<'income' | 'expense'>('income');
  readonly amount = signal('');
  readonly voucherNumber = signal('');
  readonly paymentMode = signal<TransactionData['paymentMode']>('cash');
  readonly description = signal('');
  readonly transactionDate = signal(new Date().toISOString().slice(0, 10));
  readonly attachment = signal<TransactionData['attachment']>(undefined);
  readonly editingTransaction = signal<string | null>(null);
  readonly openingAmount = signal('');
  readonly openingDate = signal(`${this.selectedMonth()}-01`);

  readonly funds: FundOption[] = [
    { id: 'gram-nidhi', label: 'ग्रामनिधी' },
    { id: '15th-finance', label: '१५ वा वित्त निधी' },
    { id: 'water-supply', label: 'पाणीपुरवठा निधी' },
    { id: '5-percent', label: '५% निधी' },
    { id: '10-percent', label: '१०% निधी' },
    { id: '15-percent', label: '१५% निधी' },
  ];

  readonly transactions = computed(() =>
    this.records().filter(
      (record): record is GpStoredRecord & { collection: 'transactions'; data: TransactionData } =>
        record.collection === 'transactions',
    ),
  );
  readonly openings = computed(() =>
    this.records().filter(
      (record): record is GpStoredRecord & { collection: 'fundOpenings'; data: FundOpeningData } =>
        record.collection === 'fundOpenings',
    ),
  );
  readonly monthTransactions = computed(() =>
    this.transactions()
      .filter(
        (record) =>
          (this.allFunds() || record.data.fundId === this.selectedFund()) &&
          record.data.transactionAt.slice(0, 7) === this.selectedMonth(),
      )
      .sort((left, right) => left.data.transactionAt.localeCompare(right.data.transactionAt)),
  );
  readonly openingBalance = computed(() => {
    const monthStart = `${this.selectedMonth()}-01`;
    const fundIds = this.allFunds() ? this.funds.map((fund) => fund.id) : [this.selectedFund()];
    const selectedOpenings = fundIds.map((fundId) =>
      this.openings()
        .filter((record) => record.data.fundId === fundId && record.data.asOfDate <= monthStart)
        .sort(
          (left, right) =>
            left.data.asOfDate.localeCompare(right.data.asOfDate) || left.created_at.localeCompare(right.created_at),
        )
        .at(-1),
    );
    if (selectedOpenings.some((opening) => !opening)) {
      return null;
    }

    return (
      selectedOpenings.reduce((total, opening) => total + (opening?.data.amount ?? 0), 0) +
      this.transactions()
        .filter(
          (record) =>
            fundIds.includes(record.data.fundId) &&
            record.data.transactionAt.slice(0, 10) >=
              (selectedOpenings.find((opening) => opening?.data.fundId === record.data.fundId)?.data.asOfDate ?? '') &&
            record.data.transactionAt.slice(0, 7) < this.selectedMonth(),
        )
        .reduce((balance, record) => balance + this.balanceDelta(record.data), 0)
    );
  });
  readonly currentIncome = computed(() => this.sumType('income'));
  readonly currentExpense = computed(() => this.sumType('expense'));
  readonly closingBalance = computed(() =>
    this.openingBalance() === null ? null : this.openingBalance()! + this.currentIncome() - this.currentExpense(),
  );
  readonly ledgerRows = computed(() => {
    let balance: number | null = this.openingBalance();
    return this.monthTransactions().map((record) => {
      if (balance !== null) {
        balance += this.balanceDelta(record.data);
      }
      return { record, balance };
    });
  });

  constructor() {
    addIcons({ arrowUndoOutline, createOutline, downloadOutline, refreshOutline });
    effect(() => {
      this.store.scope();
      this.store.recordVersion();
      if (this.auth.hasFullAdminAccess()) {
        void this.loadRecords();
      } else {
        this.records.set([]);
      }
    });
  }

  async saveTransaction(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const amount = Number(this.amount());
    if (!Number.isFinite(amount) || amount <= 0) {
      this.statusMessage.set('रक्कम शून्यापेक्षा जास्त भरा.');
      return;
    }

    this.isSaving.set(true);
    this.statusMessage.set('');
    try {
      const data: TransactionData = {
        type: this.entryType(),
        action: 'entry',
        amount,
        voucherNumber: this.voucherNumber().trim() || null,
        fundId: this.selectedFund(),
        paymentMode: this.paymentMode(),
        description: this.description().trim(),
        transactionAt: new Date(`${this.transactionDate()}T00:00:00`).toISOString(),
        ...(this.attachment() ? { attachment: this.attachment() } : {}),
      };
      if (this.editingTransaction()) {
        await this.store.replaceTransaction(this.editingTransaction()!, data);
        this.statusMessage.set('मूळ व्यवहार सुरक्षित ठेवून सुधारित नोंद जतन झाली.');
      } else {
        await this.store.addRecord({ collection: 'transactions', data });
        this.statusMessage.set('व्यवहार या डिव्हाइसवर जतन झाला.');
      }
      this.amount.set('');
      this.voucherNumber.set('');
      this.description.set('');
      this.attachment.set(undefined);
      this.editingTransaction.set(null);
      await this.loadRecords();
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'व्यवहार जतन करता आला नाही.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async saveOpeningBalance(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const amount = Number(this.openingAmount());
    if (!Number.isFinite(amount) || amount < 0) {
      this.statusMessage.set('वैध सुरुवातीची शिल्लक भरा.');
      return;
    }

    try {
      await this.store.addRecord({
        collection: 'fundOpenings',
        data: {
          fundId: this.selectedFund(),
          amount,
          asOfDate: this.openingDate(),
        },
      });
      this.showOpeningForm.set(false);
      this.openingAmount.set('');
      await this.loadRecords();
      this.statusMessage.set('सुरुवातीची शिल्लक जतन झाली.');
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'सुरुवातीची शिल्लक जतन करता आली नाही.');
    }
  }

  async handleAttachment(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      this.statusMessage.set('फक्त फोटो किंवा PDF फाईल जोडा.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      this.statusMessage.set('फाईलचा आकार ८ MB पेक्षा कमी असावा.');
      return;
    }

    try {
      const dataUrl = await this.readFile(file);
      this.attachment.set({ name: file.name, mimeType: file.type, dataUrl });
      this.statusMessage.set('');
    } catch {
      this.statusMessage.set('फाईल वाचता आली नाही.');
    }
  }

  async reverseTransaction(
    record: GpStoredRecord & { collection: 'transactions'; data: TransactionData },
  ): Promise<void> {
    if (record.data.action === 'reversal' || this.hasReversal(record.client_tx_id)) {
      return;
    }
    if (!this.document.defaultView?.confirm('हा व्यवहार रद्द करण्यासाठी audit reversal नोंदवायची?')) {
      return;
    }

    try {
      await this.store.reverseTransaction(record.client_tx_id);
      await this.loadRecords();
      this.statusMessage.set('मूळ नोंद न बदलता reversal नोंदवली.');
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'Reversal नोंदवता आली नाही.');
    }
  }

  editTransaction(record: GpStoredRecord & { collection: 'transactions'; data: TransactionData }): void {
    if (record.data.action === 'reversal' || this.hasReversal(record.client_tx_id)) {
      return;
    }

    this.editingTransaction.set(record.client_tx_id);
    this.entryType.set(record.data.type);
    this.amount.set(String(record.data.amount));
    this.voucherNumber.set(record.data.voucherNumber ?? '');
    this.selectedFund.set(record.data.fundId);
    this.paymentMode.set(record.data.paymentMode);
    this.description.set(record.data.description);
    this.transactionDate.set(record.data.transactionAt.slice(0, 10));
    this.attachment.set(record.data.attachment);
    this.statusMessage.set('बदल जतन केल्यावर मूळ नोंद reversal करून नवीन आवृत्ती नोंदवली जाईल.');
  }

  cancelEdit(): void {
    this.editingTransaction.set(null);
    this.statusMessage.set('');
  }

  hasReversal(clientTxId: string): boolean {
    return this.transactions().some(
      (record) => record.data.action === 'reversal' && record.data.reversesClientTxId === clientTxId,
    );
  }

  hasReplacement(clientTxId: string): boolean {
    return this.transactions().some(
      (record) => record.data.action === 'entry' && record.data.supersedesClientTxId === clientTxId,
    );
  }

  async downloadDocx(): Promise<void> {
    try {
      const header = ['तारीख', 'तपशील', 'जमा', 'खर्च', 'शिल्लक'];
      const rows = [
        new TableRow({
          children: header.map(
            (text) =>
              new TableCell({
                children: [new Paragraph({ children: [new TextRun({ text, bold: true })] })],
              }),
          ),
        }),
        ...this.ledgerRows().map(
          ({ record, balance }) =>
            new TableRow({
              children: [
                record.data.transactionAt.slice(0, 10),
                record.data.description || '—',
                record.data.type === 'income' ? this.money(record.data.amount) : '—',
                record.data.type === 'expense' ? this.money(record.data.amount) : '—',
                balance === null ? '—' : this.money(balance),
              ].map((text) => new TableCell({ children: [new Paragraph(text)] })),
            }),
        ),
      ];
      const document = new Document({
        sections: [
          {
            children: [
              new Paragraph({ text: this.pageTitle(), heading: HeadingLevel.HEADING_1 }),
              new Paragraph(`निधी: ${this.fundLabel(this.selectedFund())} · महिना: ${this.selectedMonth()}`),
              new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }),
            ],
          },
        ],
      });
      const blob = await Packer.toBlob(document);
      this.downloadBlob(blob, `cashbook-${this.selectedMonth()}.docx`);
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'Word फाईल तयार करता आली नाही.');
    }
  }

  downloadPdf(): void {
    this.document.defaultView?.print();
  }

  formatDate(date: string): string {
    return new Intl.DateTimeFormat('mr-IN', { dateStyle: 'medium' }).format(new Date(date));
  }

  money(amount: number): string {
    return `₹ ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(amount)}`;
  }

  fundLabel(id: string): string {
    return this.funds.find((fund) => fund.id === id)?.label ?? id;
  }

  trackRecord(_index: number, row: { record: GpStoredRecord }): string {
    return row.record.client_tx_id;
  }

  private sumType(type: TransactionData['type']): number {
    return this.monthTransactions()
      .filter((record) => record.data.type === type)
      .reduce((sum, record) => sum + (record.data.action === 'reversal' ? -record.data.amount : record.data.amount), 0);
  }

  private balanceDelta(data: TransactionData): number {
    const amount = data.type === 'income' ? data.amount : -data.amount;
    return data.action === 'reversal' ? -amount : amount;
  }

  private async loadRecords(): Promise<void> {
    try {
      this.records.set(await this.store.listRecords());
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'कॅशबुक नोंदी वाचता आल्या नाहीत.');
    }
  }

  private readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error('फाईल वाचता आली नाही.'));
      reader.readAsDataURL(file);
    });
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const window = this.document.defaultView;
    if (!window) {
      throw new Error('फाईल डाउनलोडसाठी browser उपलब्ध नाही.');
    }

    const url = window.URL.createObjectURL(blob);
    const anchor = this.document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    window.URL.revokeObjectURL(url);
  }
}
