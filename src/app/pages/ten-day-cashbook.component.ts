import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../core/auth.service';
import { TenDayCashbookService } from '../services/ten-day-cashbook.service';
import type {
  CashbookLineItem,
  CollectionCategory,
  TenDayCashbookEntry,
  TenDayFundType,
  TenDaySlotKey,
} from '../services/ten-day-cashbook.service';

interface CollectionInput {
  previous: string;
  current: string;
}

@Component({
  selector: 'app-ten-day-cashbook',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './ten-day-cashbook.component.html',
  styleUrl: './ten-day-cashbook.component.scss',
})
export class TenDayCashbookComponent {
  readonly auth = inject(AuthService);
  readonly cashbook = inject(TenDayCashbookService);
  readonly selectedMonth = signal(new Date().toISOString().slice(0, 7));
  readonly selectedSlot = signal<TenDaySlotKey>(this.currentSlot());
  readonly receiptRange = signal('');
  readonly categoryValues = signal<Record<CollectionCategory, CollectionInput>>(this.emptyCollections());
  readonly bankDeposits = signal<CashbookLineItem[]>([]);
  readonly expenses = signal<CashbookLineItem[]>([]);
  readonly finance15Expenses = signal<CashbookLineItem[]>([]);
  readonly openingFundType = signal<TenDayFundType>('samanya');
  readonly openingAmount = signal('');
  readonly isSaving = signal(false);
  readonly formMessage = signal('');

  readonly role = this.auth.cashbookRole;
  readonly isOfficer = this.auth.hasFullAdminAccess;
  readonly isTrusted = this.auth.hasTrustedCashbookRole;
  readonly isOperator = computed(() => this.role() === 'samanya_operator' || this.role() === 'pani_operator');
  readonly selectedFundType = computed<Exclude<TenDayFundType, 'finance15'>>(() =>
    this.role() === 'pani_operator' ? 'pani' : 'samanya',
  );
  readonly categoryOptions = computed(() =>
    this.role() === 'pani_operator'
      ? [
          { id: 'special_water' as const, label: 'विशेष पाणी कर' },
          { id: 'general_water' as const, label: 'सामान्य पाणी कर' },
        ]
      : [
          { id: 'building' as const, label: 'इमारत कर' },
          { id: 'health' as const, label: 'आरोग्य कर' },
          { id: 'lighting' as const, label: 'दिवाबत्ती कर' },
        ],
  );
  readonly selectedEntry = computed(
    () =>
      this.cashbook
        .entries()
        .find(
          (entry) =>
            entry.fund_type === this.selectedFundType() &&
            entry.month_key === this.selectedMonth() &&
            entry.slot_key === this.selectedSlot(),
        ) ?? null,
  );
  readonly slotSummaries = this.cashbook.slotSummaries;
  readonly overallSummary = this.cashbook.officerSummary;

  constructor() {
    effect(() => {
      const month = this.selectedMonth();
      const scope = this.cashbook.tenantSlug();
      const userId = this.auth.user()?.id;
      if (scope && userId) {
        void this.cashbook.load(month);
      } else {
        this.cashbook.clear();
      }
    });
    effect(() => {
      const entry = this.selectedEntry();
      const financeEntry = this.cashbook
        .entries()
        .find(
          (item) =>
            item.fund_type === 'finance15' &&
            item.month_key === this.selectedMonth() &&
            item.slot_key === this.selectedSlot(),
        );
      this.receiptRange.set(entry?.receipt_range === '—' ? '' : (entry?.receipt_range ?? ''));
      this.categoryValues.set({
        ...this.emptyCollections(),
        ...(entry?.collections
          ? Object.fromEntries(
              Object.entries(entry.collections).map(([key, amounts]) => [
                key,
                {
                  previous: amounts?.previous === undefined ? '' : String(amounts.previous),
                  current: amounts?.current === undefined ? '' : String(amounts.current),
                },
              ]),
            )
          : {}),
      });
      this.bankDeposits.set(entry?.bank_deposits ?? []);
      this.expenses.set(entry?.expenses ?? []);
      this.finance15Expenses.set(financeEntry?.cheque_expenses ?? []);
    });
  }

  setCollectionValue(category: CollectionCategory, field: keyof CollectionInput, value: string): void {
    this.categoryValues.update((values) => ({
      ...values,
      [category]: { ...values[category], [field]: value },
    }));
  }

  addLineItem(target: 'bank' | 'expense' | 'finance15'): void {
    const line: CashbookLineItem = {
      date: new Date().toISOString().slice(0, 10),
      amount: 0,
      referenceNumber: '',
      description: '',
    };
    this.lineItems(target).update((items) => [...items, line]);
  }

  updateLineItem(
    target: 'bank' | 'expense' | 'finance15',
    index: number,
    field: keyof CashbookLineItem,
    value: string,
  ): void {
    this.lineItems(target).update((items) =>
      items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: field === 'amount' ? Number(value) : value } : item,
      ),
    );
  }

  removeLineItem(target: 'bank' | 'expense' | 'finance15', index: number): void {
    this.lineItems(target).update((items) => items.filter((_item, itemIndex) => itemIndex !== index));
  }

  async saveSubmission(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this.formMessage.set('');
    if (!this.isTrusted()) {
      this.formMessage.set('भूमिका अधिकाऱ्याने मंजूर केलेली नाही. प्रशासकाशी संपर्क साधा.');
      return;
    }

    const collections = this.readCollections();
    const bankDeposits = this.readLineItems(this.bankDeposits(), 'बँक भरणा');
    const expenses = this.readLineItems(this.expenses(), 'खर्च');
    if (!collections || !bankDeposits || !expenses) {
      return;
    }

    this.isSaving.set(true);
    try {
      await this.cashbook.saveSubmission({
        fundType: this.selectedFundType(),
        monthKey: this.selectedMonth(),
        slotKey: this.selectedSlot(),
        receiptRange: this.receiptRange(),
        collections,
        bankDeposits,
        expenses,
      });
      this.formMessage.set(this.cashbook.savedMessage());
    } catch (error) {
      this.formMessage.set(this.errorMessage(error));
    } finally {
      this.isSaving.set(false);
    }
  }

  async saveFinance15(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this.formMessage.set('');
    const chequeExpenses = this.readLineItems(this.finance15Expenses(), 'धनादेश / १५ वा वित्त खर्च');
    if (!chequeExpenses) {
      return;
    }

    this.isSaving.set(true);
    try {
      await this.cashbook.saveFinance15Entry(this.selectedMonth(), this.selectedSlot(), chequeExpenses);
      this.formMessage.set(this.cashbook.savedMessage());
    } catch (error) {
      this.formMessage.set(this.errorMessage(error));
    } finally {
      this.isSaving.set(false);
    }
  }

  async saveOpeningBalance(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this.formMessage.set('');
    const amount = Number(this.openingAmount());
    if (!Number.isFinite(amount) || amount < 0) {
      this.formMessage.set('सुरुवातीची शिल्लक शून्य किंवा त्यापेक्षा जास्त असावी.');
      return;
    }

    this.isSaving.set(true);
    try {
      await this.cashbook.saveOpeningBalance(this.openingFundType(), this.selectedMonth(), amount);
      this.formMessage.set(this.cashbook.savedMessage());
      this.openingAmount.set('');
    } catch (error) {
      this.formMessage.set(this.errorMessage(error));
    } finally {
      this.isSaving.set(false);
    }
  }

  money(amount: number): string {
    return `₹ ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(amount)}`;
  }

  fundLabel(fundType: TenDayFundType): string {
    if (fundType === 'samanya') return 'सामान्य फंड';
    if (fundType === 'pani') return 'पाणीपट्टी फंड';
    return '१५ वा वित्त निधी';
  }

  trackLineItem(index: number): number {
    return index;
  }

  private lineItems(target: 'bank' | 'expense' | 'finance15'): typeof this.bankDeposits {
    if (target === 'bank') return this.bankDeposits;
    if (target === 'expense') return this.expenses;
    return this.finance15Expenses;
  }

  private readCollections(): TenDayCashbookEntry['collections'] | null {
    const result: TenDayCashbookEntry['collections'] = {};
    for (const category of this.categoryOptions()) {
      const values = this.categoryValues()[category.id];
      const previous = values.previous.trim() ? Number(values.previous) : 0;
      const current = values.current.trim() ? Number(values.current) : 0;
      if (!Number.isFinite(previous) || previous < 0 || !Number.isFinite(current) || current < 0) {
        this.formMessage.set(`${category.label}: रक्कम शून्य किंवा त्यापेक्षा जास्त असावी.`);
        return null;
      }
      result[category.id] = { previous, current };
    }
    return result;
  }

  private readLineItems(items: CashbookLineItem[], label: string): CashbookLineItem[] | null {
    const populated = items.filter(
      (item) => item.date.trim() || item.amount !== 0 || item.referenceNumber.trim() || item.description.trim(),
    );
    for (const item of populated) {
      if (!item.date.trim() || !Number.isFinite(item.amount) || item.amount <= 0) {
        this.formMessage.set(`${label}: प्रत्येक ओळीत तारीख आणि शून्यापेक्षा जास्त रक्कम भरा.`);
        return null;
      }
    }
    return populated;
  }

  private emptyCollections(): Record<CollectionCategory, CollectionInput> {
    return {
      building: { previous: '', current: '' },
      health: { previous: '', current: '' },
      lighting: { previous: '', current: '' },
      special_water: { previous: '', current: '' },
      general_water: { previous: '', current: '' },
    };
  }

  private currentSlot(): TenDaySlotKey {
    const day = new Date().getDate();
    return day <= 10 ? '1-10' : day <= 20 ? '11-20' : '21-end';
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'कॅशबुक नोंद जतन करता आली नाही.';
  }
}
