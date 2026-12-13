import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addCircleOutline, closeOutline, createOutline, receiptOutline } from 'ionicons/icons';

import type { GpStoredRecord, Namuna8Data, TaxCategoryId, TaxPaymentData } from '../core/gp-store.service';
import { GpStoreService } from '../core/gp-store.service';

type PropertyRecord = GpStoredRecord & { collection: 'namuna8'; data: Namuna8Data };
type PaymentRecord = GpStoredRecord & { collection: 'taxPayments'; data: TaxPaymentData };

@Component({
  selector: 'app-namuna8-page',
  standalone: true,
  templateUrl: './namuna8.page.html',
  styleUrl: './namuna8.page.scss',
  imports: [FormsModule, RouterLink, IonButton, IonContent, IonIcon],
})
export class Namuna8Page {
  private readonly store = inject(GpStoreService);
  private readonly records = signal<GpStoredRecord[]>([]);

  readonly properties = computed(() =>
    this.records().filter((record): record is PropertyRecord => record.collection === 'namuna8'),
  );
  readonly payments = computed(() =>
    this.records().filter((record): record is PaymentRecord => record.collection === 'taxPayments'),
  );
  readonly editingId = signal<string | null>(null);
  readonly selectedProperty = signal<PropertyRecord | null>(null);
  readonly paymentType = signal<'partial' | 'full'>('partial');
  readonly statusMessage = signal('');
  readonly isSaving = signal(false);
  readonly taxCategories: { id: TaxCategoryId; label: string }[] = [
    { id: 'building', label: 'इमारत कर' },
    { id: 'lighting', label: 'दिवाबत्ती कर' },
    { id: 'health', label: 'आरोग्य कर' },
    { id: 'public-water', label: 'सार्वजनिक पाणी कर' },
    { id: 'special-water', label: 'विशेष पाणी कर' },
  ];

  propertyNumber = '';
  ownerName = '';
  wardNumber = '';
  previousArrears = '';
  currentDemand = '';
  taxYear = String(new Date().getFullYear());
  paymentAmount = '';
  receiptNumber = '';
  taxCategoryId: TaxCategoryId | '' = '';
  categoryDemand = this.emptyCategoryDemand();

  constructor() {
    addIcons({ addCircleOutline, closeOutline, createOutline, receiptOutline });
    effect(() => {
      this.store.scope();
      this.store.recordVersion();
      void this.loadRecords();
    });
  }

  async saveProperty(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const data = this.readPropertyForm();
    if (!data) {
      return;
    }

    this.isSaving.set(true);
    this.statusMessage.set('');
    try {
      if (this.editingId()) {
        await this.store.updateNamuna8Record(this.editingId()!, data);
        this.statusMessage.set('मालमत्तेची सुधारित आवृत्ती जतन झाली.');
      } else {
        await this.store.addRecord({ collection: 'namuna8', data });
        this.statusMessage.set('मालमत्ता कर नोंद जतन झाली.');
      }
      this.resetForm();
      await this.loadRecords();
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'मालमत्ता नोंद जतन करता आली नाही.');
    } finally {
      this.isSaving.set(false);
    }
  }

  editProperty(record: PropertyRecord): void {
    this.editingId.set(record.client_tx_id);
    this.propertyNumber = record.data.propertyNumber;
    this.ownerName = record.data.ownerName;
    this.wardNumber = record.data.wardNumber;
    this.previousArrears = String(record.data.previousArrears);
    this.currentDemand = String(record.data.currentDemand);
    this.taxYear = record.data.taxYear;
    this.categoryDemand = this.emptyCategoryDemand();
    for (const category of this.taxCategories) {
      const amounts = record.data.taxBreakdown?.[category.id];
      if (amounts) {
        this.categoryDemand[category.id] = {
          previous: String(amounts.previous),
          current: String(amounts.current),
        };
      }
    }
  }

  cancelEdit(): void {
    this.resetForm();
  }

  beginPayment(record: PropertyRecord): void {
    if (this.totalOutstanding(record) <= 0) {
      return;
    }
    this.selectedProperty.set(record);
    this.paymentType.set('partial');
    this.paymentAmount = '';
    this.receiptNumber = '';
    this.taxCategoryId = '';
    this.statusMessage.set('');
  }

  selectPaymentType(type: 'partial' | 'full'): void {
    this.paymentType.set(type);
    const property = this.selectedProperty();
    this.paymentAmount = type === 'full' && property ? String(this.totalOutstanding(property)) : '';
  }

  async savePayment(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const property = this.selectedProperty();
    if (!property) {
      return;
    }

    const amount = this.paymentType() === 'full' ? this.totalOutstanding(property) : Number(this.paymentAmount);
    const previousOutstanding = this.outstandingArrears(property);
    const currentOutstanding = this.outstandingCurrentDemand(property);
    if (!Number.isFinite(amount) || amount <= 0 || amount > previousOutstanding + currentOutstanding) {
      this.statusMessage.set('भरणा रक्कम बाकी करापेक्षा जास्त असू शकत नाही.');
      return;
    }

    const previousArrearsPaid = Math.min(previousOutstanding, amount);
    const currentDemandPaid = Math.max(0, amount - previousArrearsPaid);
    this.isSaving.set(true);
    this.statusMessage.set('');
    try {
      await this.store.addRecord({
        collection: 'taxPayments',
        data: {
          propertyClientTxId: property.client_tx_id,
          amount,
          previousArrearsPaid,
          currentDemandPaid,
          paymentType: this.paymentType(),
          receiptNumber: this.receiptNumber.trim() || null,
          paidAt: new Date().toISOString(),
          ...(this.taxCategoryId ? { taxCategoryId: this.taxCategoryId } : {}),
        },
      });
      this.selectedProperty.set(null);
      this.statusMessage.set('कर भरणा व पावती नोंद जतन झाली.');
      await this.loadRecords();
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'कर भरणा नोंदवता आला नाही.');
    } finally {
      this.isSaving.set(false);
    }
  }

  outstandingArrears(property: PropertyRecord): number {
    const paid = this.payments()
      .filter((payment) => payment.data.propertyClientTxId === property.client_tx_id)
      .reduce((total, payment) => total + payment.data.previousArrearsPaid, 0);
    return Math.max(0, property.data.previousArrears - paid);
  }

  outstandingCurrentDemand(property: PropertyRecord): number {
    const paid = this.payments()
      .filter((payment) => payment.data.propertyClientTxId === property.client_tx_id)
      .reduce((total, payment) => total + payment.data.currentDemandPaid, 0);
    return Math.max(0, property.data.currentDemand - paid);
  }

  totalOutstanding(property: PropertyRecord): number {
    return this.outstandingArrears(property) + this.outstandingCurrentDemand(property);
  }

  paidTotal(property: PropertyRecord): number {
    return this.payments()
      .filter((payment) => payment.data.propertyClientTxId === property.client_tx_id)
      .reduce((total, payment) => total + payment.data.amount, 0);
  }

  money(amount: number): string {
    return `₹ ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(amount)}`;
  }

  trackProperty(_index: number, record: PropertyRecord): string {
    return record.client_tx_id;
  }

  private readPropertyForm(): Namuna8Data | null {
    const previousArrears = Number(this.previousArrears);
    const currentDemand = Number(this.currentDemand);
    if (!this.propertyNumber.trim() || !this.ownerName.trim() || !this.wardNumber.trim() || !this.taxYear.trim()) {
      this.statusMessage.set('मालमत्ता क्रमांक, धारकाचे नाव, वार्ड आणि कर वर्ष भरा.');
      return null;
    }
    if (
      !Number.isFinite(previousArrears) ||
      previousArrears < 0 ||
      !Number.isFinite(currentDemand) ||
      currentDemand < 0
    ) {
      this.statusMessage.set('थकबाकी आणि चालू मागणी शून्य किंवा त्यापेक्षा जास्त असावी.');
      return null;
    }

    const taxBreakdown: NonNullable<Namuna8Data['taxBreakdown']> = {};
    for (const category of this.taxCategories) {
      const entry = this.categoryDemand[category.id];
      if (!entry.previous.trim() && !entry.current.trim()) {
        continue;
      }

      const previous = entry.previous.trim() ? Number(entry.previous) : 0;
      const current = entry.current.trim() ? Number(entry.current) : 0;
      if (!Number.isFinite(previous) || previous < 0 || !Number.isFinite(current) || current < 0) {
        this.statusMessage.set(`${category.label}: रक्कम शून्य किंवा त्यापेक्षा जास्त असावी.`);
        return null;
      }
      taxBreakdown[category.id] = { previous, current };
    }

    return {
      propertyNumber: this.propertyNumber.trim(),
      ownerName: this.ownerName.trim(),
      wardNumber: this.wardNumber.trim(),
      previousArrears,
      currentDemand,
      taxYear: this.taxYear.trim(),
      ...(Object.keys(taxBreakdown).length ? { taxBreakdown } : {}),
    };
  }

  private resetForm(): void {
    this.editingId.set(null);
    this.propertyNumber = '';
    this.ownerName = '';
    this.wardNumber = '';
    this.previousArrears = '';
    this.currentDemand = '';
    this.taxYear = String(new Date().getFullYear());
    this.categoryDemand = this.emptyCategoryDemand();
  }

  private emptyCategoryDemand(): Record<TaxCategoryId, { previous: string; current: string }> {
    return {
      building: { previous: '', current: '' },
      lighting: { previous: '', current: '' },
      health: { previous: '', current: '' },
      'public-water': { previous: '', current: '' },
      'special-water': { previous: '', current: '' },
    };
  }

  private async loadRecords(): Promise<void> {
    try {
      this.records.set(await this.store.listRecords());
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'मालमत्ता नोंदी वाचता आल्या नाहीत.');
    }
  }
}
