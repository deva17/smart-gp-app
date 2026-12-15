import { Injectable, computed, inject, signal } from '@angular/core';

import type { GpScope } from '../core/gp-store.service';
import { GpStoreService } from '../core/gp-store.service';
import { AuthService } from '../core/auth.service';
import { SupabaseService } from './supabase.service';

export type TenDayFundType = 'samanya' | 'pani' | 'finance15';
export type TenDaySlotKey = '1-10' | '11-20' | '21-end';
export type CollectionCategory = 'building' | 'health' | 'lighting' | 'special_water' | 'general_water';

export interface CashbookLineItem {
  date: string;
  amount: number;
  referenceNumber: string;
  description: string;
}

export interface TenDayCollections {
  building?: { previous: number; current: number };
  health?: { previous: number; current: number };
  lighting?: { previous: number; current: number };
  special_water?: { previous: number; current: number };
  general_water?: { previous: number; current: number };
}

export interface TenDayCashbookEntry {
  id: string;
  gram_panchayat_id: string | null;
  tenant_slug: string;
  fund_type: TenDayFundType;
  month_key: string;
  slot_key: TenDaySlotKey;
  receipt_range: string | null;
  collections: TenDayCollections;
  bank_deposits: CashbookLineItem[];
  expenses: CashbookLineItem[];
  cheque_expenses: CashbookLineItem[];
  status: string;
  submitted_by: string | null;
  updated_at: string;
}

export interface CashbookOpeningBalance {
  id: string;
  gram_panchayat_id: string | null;
  tenant_slug: string;
  fund_type: TenDayFundType;
  month_key: string;
  opening_balance: number;
  updated_at: string;
}

export interface TenDaySlotSummary {
  fundType: TenDayFundType;
  slotKey: TenDaySlotKey;
  openingBalance: number;
  collections: number;
  bankDeposits: number;
  expenses: number;
  closingBalance: number;
  cashInHand: number;
}

export interface TenDaySubmission {
  fundType: Exclude<TenDayFundType, 'finance15'>;
  monthKey: string;
  slotKey: TenDaySlotKey;
  receiptRange: string;
  collections: TenDayCollections;
  bankDeposits: CashbookLineItem[];
  expenses: CashbookLineItem[];
}

@Injectable({ providedIn: 'root' })
export class TenDayCashbookService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly store = inject(GpStoreService);
  private readonly auth = inject(AuthService);
  private loadVersion = 0;
  private loadedScope: string | null = null;
  private loadedMonth: string | null = null;

  readonly entries = signal<TenDayCashbookEntry[]>([]);
  readonly openingBalances = signal<CashbookOpeningBalance[]>([]);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly savedMessage = signal('');
  readonly hasTrustedRole = this.auth.hasTrustedCashbookRole;
  readonly tenantSlug = computed(() => this.store.scope()?.subdomain ?? null);
  readonly slotSummaries = computed<TenDaySlotSummary[]>(() => {
    const entries = this.entries();
    const summaries: TenDaySlotSummary[] = [];
    for (const fundType of ['samanya', 'pani', 'finance15'] as const) {
      let carriedBalance = this.openingBalance(fundType);
      for (const slotKey of ['1-10', '11-20', '21-end'] as const) {
        const entry = entries.find((item) => item.fund_type === fundType && item.slot_key === slotKey);
        const collections = this.sumCollections(entry);
        const bankDeposits = this.sumLineItems(entry?.bank_deposits);
        const expenses = this.sumLineItems(entry?.expenses) + this.sumLineItems(entry?.cheque_expenses);
        const openingBalance = carriedBalance;
        const closingBalance = openingBalance + collections - expenses;
        const cashInHand = closingBalance - bankDeposits;
        summaries.push({
          fundType,
          slotKey,
          openingBalance,
          collections,
          bankDeposits,
          expenses,
          closingBalance,
          cashInHand,
        });
        carriedBalance = closingBalance;
      }
    }
    return summaries;
  });
  readonly officerSummary = computed(() => {
    const summaries = this.slotSummaries();
    const finalSlots = summaries.filter((summary) => summary.slotKey === '21-end');
    return {
      collections: summaries.reduce((total, row) => total + row.collections, 0),
      bankDeposits: summaries.reduce((total, row) => total + row.bankDeposits, 0),
      expenses: summaries.reduce((total, row) => total + row.expenses, 0),
      closingBalance: finalSlots.reduce((total, row) => total + row.closingBalance, 0),
      cashInHand: finalSlots.reduce((total, row) => total + row.cashInHand, 0),
    };
  });

  async load(monthKey: string): Promise<void> {
    const scope = this.requireScope();
    const loadVersion = ++this.loadVersion;
    this.isLoading.set(true);
    this.error.set(null);
    if (this.loadedScope !== scope.subdomain || this.loadedMonth !== monthKey) {
      this.entries.set([]);
      this.openingBalances.set([]);
    }
    this.loadedScope = scope.subdomain;
    this.loadedMonth = monthKey;

    try {
      const entriesRequest = this.supabase
        .from('gp_ten_day_cashbook_entries')
        .select('*')
        .eq('tenant_slug', scope.subdomain)
        .eq('month_key', monthKey)
        .order('slot_key', { ascending: true });
      const openingsRequest = this.auth.hasFullAdminAccess()
        ? this.supabase
            .from('gp_cashbook_opening_balances')
            .select('*')
            .eq('tenant_slug', scope.subdomain)
            .eq('month_key', monthKey)
        : Promise.resolve({ data: [], error: null });
      const [entriesResult, openingsResult] = await Promise.all([entriesRequest, openingsRequest]);
      if (entriesResult.error) {
        throw new Error(this.formatSupabaseError(entriesResult.error));
      }
      if (openingsResult.error) {
        throw new Error(this.formatSupabaseError(openingsResult.error));
      }
      if (loadVersion !== this.loadVersion || this.store.scope()?.subdomain !== scope.subdomain) {
        return;
      }

      this.entries.set((entriesResult.data ?? []) as TenDayCashbookEntry[]);
      this.openingBalances.set((openingsResult.data ?? []) as CashbookOpeningBalance[]);
    } catch (error) {
      if (loadVersion === this.loadVersion) {
        this.error.set(this.errorMessage(error));
      }
    } finally {
      if (loadVersion === this.loadVersion) {
        this.isLoading.set(false);
      }
    }
  }

  clear(): void {
    this.loadVersion++;
    this.loadedScope = null;
    this.loadedMonth = null;
    this.entries.set([]);
    this.openingBalances.set([]);
    this.isLoading.set(false);
    this.error.set(null);
    this.savedMessage.set('');
  }

  async saveSubmission(submission: TenDaySubmission): Promise<void> {
    const scope = this.requireScope();
    const role = this.auth.assignedCashbookRole();
    this.savedMessage.set('');
    if (!role || !this.auth.hasTrustedCashbookRole()) {
      throw new Error('प्रवेश अधिकाऱ्याने मंजूर केलेला नाही. कृपया ग्रामपंचायत प्रशासकाशी संपर्क साधा.');
    }
    if (
      (role === 'samanya_operator' && submission.fundType !== 'samanya') ||
      (role === 'pani_operator' && submission.fundType !== 'pani')
    ) {
      throw new Error('या लॉगिनला निवडलेल्या निधीची नोंद करण्याची परवानगी नाही.');
    }

    const { error } = await this.supabase.from('gp_ten_day_cashbook_entries').upsert(
      {
        gram_panchayat_id: scope.gram_panchayat_id,
        tenant_slug: scope.subdomain,
        fund_type: submission.fundType,
        month_key: submission.monthKey,
        slot_key: submission.slotKey,
        receipt_range: this.optionalText(submission.receiptRange),
        collections: submission.collections,
        bank_deposits: submission.bankDeposits.map((item) => this.normalizeLineItem(item)),
        expenses: submission.expenses.map((item) => this.normalizeLineItem(item)),
        cheque_expenses: [],
        status: 'submitted',
        submitted_by: this.auth.user()?.id ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'tenant_slug,fund_type,month_key,slot_key' },
    );
    if (error) {
      throw new Error(this.formatSupabaseError(error));
    }

    await this.load(submission.monthKey);
    this.savedMessage.set('१० दिवसांची नोंद यशस्वीरित्या जतन झाली.');
  }

  async saveFinance15Entry(
    monthKey: string,
    slotKey: TenDaySlotKey,
    chequeExpenses: CashbookLineItem[],
  ): Promise<void> {
    const scope = this.requireScope();
    if (!this.auth.hasFullAdminAccess()) {
      throw new Error('१५ वा वित्त निधी नोंदवण्यासाठी अधिकारी परवानगी आवश्यक आहे.');
    }

    this.savedMessage.set('');
    const { error } = await this.supabase.from('gp_ten_day_cashbook_entries').upsert(
      {
        gram_panchayat_id: scope.gram_panchayat_id,
        tenant_slug: scope.subdomain,
        fund_type: 'finance15',
        month_key: monthKey,
        slot_key: slotKey,
        receipt_range: '—',
        collections: {},
        bank_deposits: [],
        expenses: [],
        cheque_expenses: chequeExpenses.map((item) => this.normalizeLineItem(item)),
        status: 'submitted',
        submitted_by: this.auth.user()?.id ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'tenant_slug,fund_type,month_key,slot_key' },
    );
    if (error) {
      throw new Error(this.formatSupabaseError(error));
    }

    await this.load(monthKey);
    this.savedMessage.set('१५ वा वित्त निधीची नोंद यशस्वीरित्या जतन झाली.');
  }

  async saveOpeningBalance(fundType: TenDayFundType, monthKey: string, amount: number): Promise<void> {
    const scope = this.requireScope();
    if (!this.auth.hasFullAdminAccess()) {
      throw new Error('सुरुवातीची शिल्लक जतन करण्यासाठी अधिकारी परवानगी आवश्यक आहे.');
    }
    this.savedMessage.set('');
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error('सुरुवातीची शिल्लक शून्य किंवा त्यापेक्षा जास्त असावी.');
    }

    const { error } = await this.supabase.from('gp_cashbook_opening_balances').upsert(
      {
        gram_panchayat_id: scope.gram_panchayat_id,
        tenant_slug: scope.subdomain,
        fund_type: fundType,
        month_key: monthKey,
        opening_balance: amount,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'tenant_slug,fund_type,month_key' },
    );
    if (error) {
      throw new Error(this.formatSupabaseError(error));
    }

    await this.load(monthKey);
    this.savedMessage.set('सुरुवातीची शिल्लक यशस्वीरित्या जतन झाली.');
  }

  openingBalance(fundType: TenDayFundType): number {
    const balance = this.openingBalances().find((row) => row.fund_type === fundType)?.opening_balance;
    return Number(balance) || 0;
  }

  private sumCollections(entry: TenDayCashbookEntry | undefined): number {
    if (!entry) return 0;
    return Object.values(entry.collections ?? {}).reduce(
      (total, amounts) => total + (amounts?.previous ?? 0) + (amounts?.current ?? 0),
      0,
    );
  }

  private sumLineItems(items: CashbookLineItem[] | undefined): number {
    return (items ?? []).reduce((total, item) => total + (Number(item.amount) || 0), 0);
  }

  private requireScope(): GpScope {
    const scope = this.store.scope();
    if (!scope) {
      throw new Error('कॅशबुक उघडण्यापूर्वी ग्रामपंचायत scope निवडा.');
    }
    return scope;
  }

  private normalizeLineItem(item: CashbookLineItem): CashbookLineItem {
    return {
      date: this.optionalText(item.date),
      amount: item.amount,
      referenceNumber: this.optionalText(item.referenceNumber),
      description: this.optionalText(item.description),
    };
  }

  private optionalText(value: string | null | undefined): string {
    return value?.trim() || '—';
  }

  private formatSupabaseError(error: { message: string; details?: string; hint?: string; code?: string }): string {
    return [error.message, error.details, error.hint, error.code ? `(${error.code})` : undefined]
      .filter(Boolean)
      .join(' · ');
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'कॅशबुक नोंदी वाचता आल्या नाहीत.';
  }
}
