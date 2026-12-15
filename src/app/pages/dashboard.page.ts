import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowForwardOutline,
  calendarOutline,
  cashOutline,
  documentTextOutline,
  downloadOutline,
  megaphoneOutline,
  receiptOutline,
  sparklesOutline,
  walletOutline,
} from 'ionicons/icons';

import type {
  FundOpeningData,
  GpStoredRecord,
  Namuna8Data,
  ScheduleData,
  TaxPaymentData,
  TransactionData,
} from '../core/gp-store.service';
import { GpStoreService } from '../core/gp-store.service';
import { AuthService } from '../core/auth.service';
import { TenDayCashbookService } from '../services/ten-day-cashbook.service';

interface DashboardAction {
  label: string;
  path: string;
  icon: string;
  tone: 'blue' | 'green' | 'amber' | 'rose';
}

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  imports: [RouterLink, IonButton, IonContent, IonIcon],
})
export class DashboardPage {
  private readonly store = inject(GpStoreService);
  private readonly auth = inject(AuthService);
  readonly tenDayCashbook = inject(TenDayCashbookService);
  private readonly records = signal<GpStoredRecord[]>([]);
  readonly selectedCashbookMonth = signal(new Date().toISOString().slice(0, 7));

  readonly pendingCount = this.store.pendingCount;
  readonly syncMessage = signal('');
  readonly isLoading = signal(true);
  readonly transactions = computed(() =>
    this.records().filter(
      (record): record is GpStoredRecord & { collection: 'transactions'; data: TransactionData } =>
        record.collection === 'transactions',
    ),
  );
  readonly properties = computed(() =>
    this.records().filter(
      (record): record is GpStoredRecord & { collection: 'namuna8'; data: Namuna8Data } =>
        record.collection === 'namuna8',
    ),
  );
  readonly taxPayments = computed(() =>
    this.records().filter(
      (record): record is GpStoredRecord & { collection: 'taxPayments'; data: TaxPaymentData } =>
        record.collection === 'taxPayments',
    ),
  );
  readonly fundOpenings = computed(() =>
    this.records().filter(
      (record): record is GpStoredRecord & { collection: 'fundOpenings'; data: FundOpeningData } =>
        record.collection === 'fundOpenings',
    ),
  );
  readonly incomeTotal = computed(() =>
    this.transactions()
      .filter((record) => record.data.type === 'income')
      .reduce(
        (total, record) => total + (record.data.action === 'reversal' ? -record.data.amount : record.data.amount),
        0,
      ),
  );
  readonly expenseTotal = computed(() =>
    this.transactions()
      .filter((record) => record.data.type === 'expense')
      .reduce(
        (total, record) => total + (record.data.action === 'reversal' ? -record.data.amount : record.data.amount),
        0,
      ),
  );
  readonly totalDemand = computed(() =>
    this.properties().reduce((total, record) => total + record.data.previousArrears + record.data.currentDemand, 0),
  );
  readonly totalCollected = computed(() => this.taxPayments().reduce((total, record) => total + record.data.amount, 0));
  readonly pendingDemand = computed(() => Math.max(0, this.totalDemand() - this.totalCollected()));
  readonly balanceTotal = computed(() => {
    const fundIds = ['gram-nidhi', '15th-finance', 'water-supply', '5-percent', '10-percent', '15-percent'];
    const today = new Date().toISOString().slice(0, 10);
    const openingBalances = fundIds.map((fundId) =>
      this.fundOpenings()
        .filter((record) => record.data.fundId === fundId && record.data.asOfDate <= today)
        .sort(
          (left, right) =>
            left.data.asOfDate.localeCompare(right.data.asOfDate) || left.created_at.localeCompare(right.created_at),
        )
        .at(-1),
    );
    if (openingBalances.some((record) => !record)) {
      return null;
    }

    return openingBalances.reduce((balance, opening) => {
      const currentOpening = opening!;
      return (
        balance +
        currentOpening.data.amount +
        this.transactions()
          .filter(
            (record) =>
              record.data.fundId === currentOpening.data.fundId &&
              record.data.transactionAt.slice(0, 10) >= currentOpening.data.asOfDate &&
              record.data.transactionAt.slice(0, 10) <= today,
          )
          .reduce((total, record) => total + this.balanceDelta(record.data), 0)
      );
    }, 0);
  });
  readonly collectionPercent = computed(() => {
    const demand = this.totalDemand();
    if (demand <= 0) {
      return null;
    }

    return Math.min(100, Math.round((this.totalCollected() / demand) * 100));
  });
  readonly metrics = computed(() => [
    {
      label: 'एकूण जमा',
      value: this.transactions().length ? this.formatCurrency(this.incomeTotal()) : '₹ —',
      tone: 'green',
      sparkline: this.sparkline('income'),
    },
    {
      label: 'एकूण खर्च',
      value: this.transactions().length ? this.formatCurrency(this.expenseTotal()) : '₹ —',
      tone: 'rose',
      sparkline: this.sparkline('expense'),
    },
    {
      label: 'कर वसुली %',
      value: this.collectionPercent() === null ? '—%' : `${this.collectionPercent()}%`,
      tone: 'blue',
      sparkline: this.sparkline('tax'),
    },
    {
      label: 'शिल्लक निधी',
      value: this.balanceTotal() === null ? '₹ —' : this.formatCurrency(this.balanceTotal()!),
      tone: 'amber',
      sparkline: this.sparkline('balance'),
    },
  ]);
  readonly ringOffset = computed(() => 276.46 * (1 - (this.collectionPercent() ?? 0) / 100));
  readonly upcomingMeeting = computed(() => {
    const now = new Date();
    const meeting = this.records()
      .filter(
        (record): record is GpStoredRecord & { collection: 'schedules'; data: ScheduleData } =>
          record.collection === 'schedules' && new Date(record.data.startsAt) >= now,
      )
      .sort((left, right) => left.data.startsAt.localeCompare(right.data.startsAt))[0];

    if (!meeting || meeting.collection !== 'schedules') {
      return null;
    }

    return {
      title: meeting.data.title,
      date: new Intl.DateTimeFormat('mr-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(meeting.data.startsAt),
      ),
    };
  });

  readonly actions: DashboardAction[] = [
    { label: 'नवीन जमा / खर्च', path: '/admin/cashbook', icon: 'cash-outline', tone: 'green' },
    { label: 'नमुना ८ कर', path: '/admin/namuna-8', icon: 'receipt-outline', tone: 'blue' },
    { label: 'सर्व निधी कॅशबुक', path: '/admin/funds', icon: 'wallet-outline', tone: 'amber' },
    { label: 'AI ठराव तयार करा', path: '/admin/resolutions', icon: 'sparkles-outline', tone: 'rose' },
    { label: 'अहवाल डाउनलोड', path: '/admin/tax-demand-report', icon: 'download-outline', tone: 'blue' },
    { label: 'पुश नोटिफिकेशन', path: '/admin/notifications', icon: 'megaphone-outline', tone: 'amber' },
  ];

  constructor() {
    addIcons({
      alertCircleOutline,
      arrowForwardOutline,
      calendarOutline,
      cashOutline,
      documentTextOutline,
      downloadOutline,
      megaphoneOutline,
      receiptOutline,
      sparklesOutline,
      walletOutline,
    });

    effect(() => {
      this.store.scope();
      this.store.recordVersion();
      void this.loadRecords();
    });
    effect(() => {
      const scope = this.store.scope();
      const month = this.selectedCashbookMonth();
      const userId = this.auth.user()?.id;
      if (scope && userId) {
        void this.tenDayCashbook.load(month);
      } else {
        this.tenDayCashbook.clear();
      }
    });
  }

  async syncNow(): Promise<void> {
    this.syncMessage.set('');
    try {
      await this.store.syncNow();
      this.syncMessage.set('सिंक पूर्ण झाले.');
    } catch (error) {
      this.syncMessage.set(error instanceof Error ? error.message : 'सिंक करताना त्रुटी आली.');
    }
  }

  private async loadRecords(): Promise<void> {
    this.isLoading.set(true);
    try {
      const records = await this.store.listRecords();
      this.records.set(records);
    } catch (error) {
      this.syncMessage.set(error instanceof Error ? error.message : 'नोंदी वाचता आल्या नाहीत.');
    } finally {
      this.isLoading.set(false);
    }
  }

  formatCurrency(amount: number): string {
    return `₹ ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(amount)}`;
  }

  formatTenDayCurrency(amount: number): string {
    return this.formatCurrency(amount);
  }

  private sparkline(type: 'income' | 'expense' | 'tax' | 'balance'): string {
    const now = new Date();
    const dayTotals = Array.from({ length: 7 }, (_unused, index) => {
      const date = new Date(now);
      date.setDate(now.getDate() - (6 - index));
      const key = date.toISOString().slice(0, 10);
      if (type === 'tax') {
        return this.taxPayments()
          .filter((record) => record.data.paidAt.slice(0, 10) === key)
          .reduce((total, record) => total + record.data.amount, 0);
      }

      return this.transactions()
        .filter(
          (record) =>
            record.data.transactionAt.slice(0, 10) === key &&
            (type === 'balance' ||
              (type === 'income' && record.data.type === 'income') ||
              (type === 'expense' && record.data.type === 'expense')),
        )
        .reduce(
          (total, record) =>
            total +
            (type === 'balance'
              ? this.balanceDelta(record.data)
              : record.data.action === 'reversal'
                ? -record.data.amount
                : record.data.amount),
          0,
        );
    });

    const max = Math.max(...dayTotals);
    if (max === 0) {
      return 'M0 24 H120';
    }

    return dayTotals
      .map((value, index) => `${index === 0 ? 'M' : 'L'}${index * 20},${23 - (value / max) * 18}`)
      .join(' ');
  }

  private balanceDelta(data: TransactionData): number {
    const signedAmount = data.type === 'income' ? data.amount : -data.amount;
    return data.action === 'reversal' ? -signedAmount : signedAmount;
  }
}
