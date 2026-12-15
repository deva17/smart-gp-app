import { DOCUMENT } from '@angular/common';
import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';

export interface GpScope {
  gram_panchayat_id: string;
  subdomain: string;
}

export interface ReceiptAttachment {
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface TransactionData {
  type: 'income' | 'expense';
  action: 'entry' | 'reversal';
  amount: number;
  voucherNumber: string | null;
  fundId: string;
  paymentMode: 'cash' | 'bank-upi' | 'cheque';
  description: string;
  transactionAt: string;
  attachment?: ReceiptAttachment;
  reversesClientTxId?: string;
  supersedesClientTxId?: string;
}

export interface FundOpeningData {
  fundId: string;
  amount: number;
  asOfDate: string;
}

export interface Namuna8Data {
  propertyNumber: string;
  ownerName: string;
  wardNumber: string;
  previousArrears: number;
  currentDemand: number;
  taxYear: string;
  taxBreakdown?: Partial<Record<TaxCategoryId, { previous: number; current: number }>>;
}

export type TaxCategoryId = 'building' | 'lighting' | 'health' | 'public-water' | 'special-water';

export interface TaxPaymentData {
  propertyClientTxId: string;
  amount: number;
  previousArrearsPaid: number;
  currentDemandPaid: number;
  paymentType: 'partial' | 'full';
  receiptNumber: string | null;
  paidAt: string;
  taxCategoryId?: TaxCategoryId;
}

export interface TourReportData {
  visitedAt: string;
  purpose: string;
  notes?: string;
}

export interface ScheduleData {
  title: string;
  startsAt: string;
  notes?: string;
}

export interface ResolutionData {
  title: string;
  resolutionNumber?: string;
  date?: string;
  body: string;
}

export interface FinanceReportData {
  financialYear: string;
  boundGrant: number;
  unboundGrant: number;
  interestReceived: number;
  asskPayment: number;
  otherPayment: number;
}

export interface PublicNoticeData {
  title: string;
  body: string;
  publishAt: string;
  scheduleClientTxId?: string;
}

export interface NotificationData {
  title: string;
  message: string;
  sentAt: string;
  deliveryStatus: 'sent';
}

export interface GpRecordDataByCollection {
  transactions: TransactionData;
  fundOpenings: FundOpeningData;
  namuna8: Namuna8Data;
  taxPayments: TaxPaymentData;
  tours: TourReportData;
  schedules: ScheduleData;
  resolutions: ResolutionData;
  financeReports: FinanceReportData;
  publicNotices: PublicNoticeData;
  notifications: NotificationData;
}

export type GpCollection = keyof GpRecordDataByCollection;

export type GpRecordInput = {
  [K in GpCollection]: { collection: K; data: GpRecordDataByCollection[K] };
}[GpCollection];

export type GpStoredRecord = GpRecordInput &
  GpScope & {
    client_tx_id: string;
    synced: boolean;
    created_at: string;
    updated_at: string;
    normalized_property_number?: string;
    revision_history?: { recorded_at: string; data: Namuna8Data }[];
  };

export interface GpSyncTransport {
  sync(records: readonly GpStoredRecord[]): Promise<void>;
  pull?(scope: GpScope): Promise<GpStoredRecord[]>;
}

export const GP_SYNC_TRANSPORT = new InjectionToken<GpSyncTransport>('GP_SYNC_TRANSPORT');

type SyncState = 'idle' | 'syncing' | 'error';

const DATABASE_NAME = 'smart-gp-admin';
const DATABASE_VERSION = 2;
const STORE_NAME = 'records';
const SCOPE_STORAGE_KEY = 'smart-gp-admin-scope';

@Injectable({ providedIn: 'root' })
export class GpStoreService {
  private readonly document = inject(DOCUMENT);
  private readonly browserWindow = this.document.defaultView;
  private readonly syncTransport = inject(GP_SYNC_TRANSPORT, { optional: true });
  private databasePromise: Promise<IDBDatabase> | null = null;
  private syncPromise: Promise<void> | null = null;

  readonly scope = signal<GpScope | null>(this.readStoredScope());
  readonly pendingCount = signal(0);
  readonly syncState = signal<SyncState>('idle');
  readonly syncError = signal<string | null>(null);
  readonly recordVersion = signal(0);
  readonly isOnline = signal(this.browserWindow?.navigator.onLine ?? false);
  readonly hasPendingRecords = computed(() => this.pendingCount() > 0);

  constructor() {
    this.browserWindow?.addEventListener('online', this.handleOnline);
    this.browserWindow?.addEventListener('offline', this.handleOffline);
    void this.refreshPendingCount().catch((error: unknown) => this.recordSyncError(error));
  }

  async setScope(scope: GpScope | null): Promise<void> {
    if (scope) {
      const gramPanchayatId = scope.gram_panchayat_id.trim();
      const subdomain = scope.subdomain.trim().toLowerCase();
      if (!gramPanchayatId || !subdomain) {
        throw new Error('ग्रामपंचायत ID आणि subdomain आवश्यक आहेत.');
      }

      scope = { gram_panchayat_id: gramPanchayatId, subdomain };
      this.browserWindow?.localStorage.setItem(SCOPE_STORAGE_KEY, JSON.stringify(scope));
    } else {
      this.browserWindow?.localStorage.removeItem(SCOPE_STORAGE_KEY);
    }

    this.scope.set(scope);
    await this.refreshPendingCount();
    if (scope && this.isOnline()) {
      await this.syncPending();
    }
  }

  async addRecord(recordInput: GpRecordInput): Promise<GpStoredRecord> {
    const scope = this.scope();
    if (!scope) {
      throw new Error('नोंद जतन करण्यापूर्वी ग्रामपंचायत scope निवडा.');
    }

    const record = this.createStoredRecord(recordInput, scope);

    try {
      const database = await this.openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).add(record);
      await this.waitForTransaction(transaction);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'ConstraintError') {
        throw new Error('या ग्रामपंचायतीत हा मालमत्ता क्रमांक आधीच नोंदवला आहे.', { cause: error });
      }
      throw error;
    }

    this.recordVersion.update((version) => version + 1);
    await this.refreshPendingCount();
    if (this.isOnline()) {
      void this.syncPending().catch((error: unknown) => this.recordSyncError(error));
    }

    return record;
  }

  async markRecordSynced(clientTxId: string): Promise<void> {
    const scope = this.scope();
    if (!scope) {
      throw new Error('नोंद सिंक करण्यापूर्वी ग्रामपंचायत scope निवडा.');
    }

    const database = await this.openDatabase();
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(clientTxId);
    let failure: Error | null = null;
    request.onsuccess = () => {
      const record = request.result as GpStoredRecord | undefined;
      if (!record || record.gram_panchayat_id !== scope.gram_panchayat_id || record.subdomain !== scope.subdomain) {
        failure = new Error('सिंक स्थिती बदलण्यासाठी नोंद सापडली नाही.');
        transaction.abort();
        return;
      }

      store.put({ ...record, synced: true });
    };

    await this.waitForTransaction(transaction).catch((error: unknown) => {
      if (failure) {
        throw failure;
      }
      throw error;
    });
    this.recordVersion.update((version) => version + 1);
    await this.refreshPendingCount();
  }

  async reverseTransaction(clientTxId: string): Promise<GpStoredRecord> {
    const [reversal] = await this.writeTransactionCorrection(clientTxId);
    if (!reversal) {
      throw new Error('Reversal नोंद तयार झाली नाही.');
    }
    return reversal;
  }

  async replaceTransaction(clientTxId: string, replacement: TransactionData): Promise<GpStoredRecord> {
    const [, replacementRecord] = await this.writeTransactionCorrection(clientTxId, replacement);
    if (!replacementRecord) {
      throw new Error('नवीन व्यवहार नोंद तयार झाली नाही.');
    }
    return replacementRecord;
  }

  async updateNamuna8Record(clientTxId: string, data: Namuna8Data): Promise<GpStoredRecord> {
    const scope = this.scope();
    if (!scope) {
      throw new Error('मालमत्ता बदलण्यापूर्वी ग्रामपंचायत scope निवडा.');
    }

    const database = await this.openDatabase();
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(clientTxId);
    let updatedRecord: GpStoredRecord | null = null;
    let failure: Error | null = null;

    request.onsuccess = () => {
      const existing = request.result as GpStoredRecord | undefined;
      if (
        !existing ||
        existing.collection !== 'namuna8' ||
        existing.gram_panchayat_id !== scope.gram_panchayat_id ||
        existing.subdomain !== scope.subdomain
      ) {
        failure = new Error('मालमत्तेची नोंद सापडली नाही.');
        transaction.abort();
        return;
      }

      updatedRecord = {
        ...existing,
        data,
        normalized_property_number: this.normalizePropertyNumber(data.propertyNumber),
        revision_history: [
          ...(existing.revision_history ?? []),
          { recorded_at: new Date().toISOString(), data: existing.data },
        ],
        synced: false,
        updated_at: new Date().toISOString(),
      };
      store.put(updatedRecord);
    };

    await this.waitForTransaction(transaction).catch((error: unknown) => {
      if (failure) {
        throw failure;
      }
      if (error instanceof DOMException && error.name === 'ConstraintError') {
        throw new Error('या ग्रामपंचायतीत हा मालमत्ता क्रमांक आधीच नोंदवला आहे.', { cause: error });
      }
      throw error;
    });

    if (!updatedRecord) {
      throw new Error('मालमत्ता नोंद अपडेट झाली नाही.');
    }

    this.recordVersion.update((version) => version + 1);
    await this.refreshPendingCount();
    if (this.isOnline()) {
      void this.syncPending().catch((error: unknown) => this.recordSyncError(error));
    }
    return updatedRecord;
  }

  async listRecords(collection?: GpCollection): Promise<GpStoredRecord[]> {
    const scope = this.scope();
    if (!scope) {
      return [];
    }

    const database = await this.openDatabase();
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const index = transaction.objectStore(STORE_NAME).index('scope');
    const records = (await this.requestResult(
      index.getAll(IDBKeyRange.only([scope.gram_panchayat_id, scope.subdomain])),
    )) as GpStoredRecord[];
    await this.waitForTransaction(transaction);
    return collection ? records.filter((record) => record.collection === collection) : records;
  }

  async pendingSyncCount(): Promise<number> {
    const scope = this.scope();
    if (!scope) {
      return 0;
    }

    const records = await this.listRecords();
    return records.filter((record) => record.gram_panchayat_id === scope.gram_panchayat_id && !record.synced).length;
  }

  async syncNow(): Promise<void> {
    if (!this.isOnline()) {
      throw new Error('इंटरनेट उपलब्ध झाल्यावर पुन्हा सिंक करा.');
    }

    await this.syncPending();
  }

  async refreshFromRemote(): Promise<void> {
    if (!this.isOnline()) {
      return;
    }

    await this.syncPending();
  }

  private normalizePropertyNumber(propertyNumber: string): string {
    return propertyNumber.trim().toLocaleLowerCase().replace(/\s+/g, '');
  }

  private async writeTransactionCorrection(
    clientTxId: string,
    replacement?: TransactionData,
  ): Promise<GpStoredRecord[]> {
    const scope = this.scope();
    if (!scope) {
      throw new Error('व्यवहार दुरुस्त करण्यापूर्वी ग्रामपंचायत scope निवडा.');
    }

    const database = await this.openDatabase();
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.index('scope').getAll(IDBKeyRange.only([scope.gram_panchayat_id, scope.subdomain]));
    let correctedRecords: GpStoredRecord[] = [];
    let failure: Error | null = null;

    request.onsuccess = () => {
      const records = request.result as GpStoredRecord[];
      const original = records.find(
        (record) => record.client_tx_id === clientTxId && record.collection === 'transactions',
      );
      if (!original || original.collection !== 'transactions') {
        failure = new Error('दुरुस्तीसाठी मूळ व्यवहार सापडला नाही.');
        transaction.abort();
        return;
      }

      const alreadyReversed = records.some(
        (record) => record.collection === 'transactions' && record.data.reversesClientTxId === clientTxId,
      );
      if (alreadyReversed || original.data.action === 'reversal') {
        failure = new Error('या व्यवहारासाठी reversal आधीच नोंदवले आहे.');
        transaction.abort();
        return;
      }

      const now = new Date().toISOString();
      const reversal = this.createStoredRecord(
        {
          collection: 'transactions',
          data: {
            ...original.data,
            action: 'reversal',
            voucherNumber: null,
            description: `रद्द नोंद: ${original.data.description || original.data.voucherNumber || 'मूळ व्यवहार'}`,
            transactionAt: now,
            attachment: undefined,
            reversesClientTxId: clientTxId,
          },
        },
        scope,
        now,
      );
      correctedRecords = [reversal];
      store.add(reversal);

      if (replacement) {
        const replacementRecord = this.createStoredRecord(
          {
            collection: 'transactions',
            data: {
              ...replacement,
              action: 'entry',
              supersedesClientTxId: clientTxId,
            },
          },
          scope,
          now,
        );
        correctedRecords.push(replacementRecord);
        store.add(replacementRecord);
      }
    };

    try {
      await this.waitForTransaction(transaction);
    } catch (error) {
      if (failure) {
        throw failure;
      }
      throw error;
    }

    this.recordVersion.update((version) => version + correctedRecords.length);
    await this.refreshPendingCount();
    if (this.isOnline()) {
      void this.syncPending().catch((error: unknown) => this.recordSyncError(error));
    }
    return correctedRecords;
  }

  private createStoredRecord(
    recordInput: GpRecordInput,
    scope: GpScope,
    now = new Date().toISOString(),
  ): GpStoredRecord {
    return {
      ...recordInput,
      ...scope,
      client_tx_id: this.createClientTransactionId(),
      synced: false,
      created_at: now,
      updated_at: now,
      ...(recordInput.collection === 'namuna8'
        ? { normalized_property_number: this.normalizePropertyNumber(recordInput.data.propertyNumber) }
        : {}),
    };
  }

  private async syncPending(): Promise<void> {
    if (this.syncPromise) {
      return this.syncPromise;
    }

    this.syncPromise = this.performSync();
    try {
      await this.syncPromise;
    } finally {
      this.syncPromise = null;
    }
  }

  private async performSync(): Promise<void> {
    const scope = this.scope();
    if (!scope) {
      throw new Error('सिंक करण्यासाठी ग्रामपंचायत scope सेट केलेला नाही.');
    }

    const pending = (await this.listRecords()).filter(
      (record) => !record.synced && this.isRemoteSyncCollection(record.collection),
    );
    if (pending.length === 0 && !this.syncTransport?.pull) {
      this.syncState.set('idle');
      this.syncError.set(null);
      this.pendingCount.set(0);
      return;
    }

    if (!this.syncTransport) {
      if (pending.length > 0) {
        throw new Error('सर्व्हर सिंक सेवा कॉन्फिगर केलेली नाही. नोंदी या डिव्हाइसवर सुरक्षित आहेत.');
      }
      return;
    }

    this.syncState.set('syncing');
    this.syncError.set(null);
    try {
      if (pending.length > 0) {
        await this.syncTransport.sync(pending);
      }

      const remoteRecords = this.syncTransport.pull ? await this.syncTransport.pull(scope) : [];
      await this.mergeRemoteRecords(remoteRecords, scope);
      if (pending.length > 0) {
        await this.markSyncedRecords(pending);
      }
      await this.refreshPendingCount();
      this.syncState.set('idle');
    } catch (error) {
      this.recordSyncError(error);
      throw error;
    }
  }

  private async markSyncedRecords(records: readonly GpStoredRecord[]): Promise<void> {
    const database = await this.openDatabase();
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    for (const syncedRecord of records) {
      const request = store.get(syncedRecord.client_tx_id);
      request.onsuccess = () => {
        const current = request.result as GpStoredRecord | undefined;
        if (current?.updated_at === syncedRecord.updated_at) {
          store.put({ ...current, synced: true });
        }
      };
    }
    await this.waitForTransaction(transaction);
  }

  private isRemoteSyncCollection(collection: GpCollection): boolean {
    return (
      collection === 'transactions' ||
      collection === 'fundOpenings' ||
      collection === 'namuna8' ||
      collection === 'taxPayments' ||
      collection === 'tours' ||
      collection === 'schedules' ||
      collection === 'financeReports'
    );
  }

  private async mergeRemoteRecords(records: readonly GpStoredRecord[], scope: GpScope): Promise<void> {
    if (records.length === 0) {
      return;
    }

    const database = await this.openDatabase();
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.index('scope').getAll(IDBKeyRange.only([scope.gram_panchayat_id, scope.subdomain]));
    request.onsuccess = () => {
      const localRecords = request.result as GpStoredRecord[];
      const localById = new Map(localRecords.map((record) => [record.client_tx_id, record]));
      for (const remoteRecord of records) {
        if (remoteRecord.subdomain !== scope.subdomain) {
          continue;
        }

        const scopedRemoteRecord = { ...remoteRecord, gram_panchayat_id: scope.gram_panchayat_id };
        const localRecord = localById.get(scopedRemoteRecord.client_tx_id);
        if (!localRecord || (localRecord.synced && remoteRecord.updated_at >= localRecord.updated_at)) {
          store.put({ ...scopedRemoteRecord, synced: true });
        }
      }
    };
    await this.waitForTransaction(transaction);
    this.recordVersion.update((version) => version + records.length);
  }

  private async refreshPendingCount(): Promise<void> {
    const scope = this.scope();
    if (!scope) {
      this.pendingCount.set(0);
      return;
    }

    const records = await this.listRecords();
    this.pendingCount.set(records.filter((record) => !record.synced).length);
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (this.databasePromise) {
      return this.databasePromise;
    }

    const indexedDb = this.browserWindow?.indexedDB;
    if (!indexedDb) {
      return Promise.reject(new Error('या डिव्हाइसवर IndexedDB उपलब्ध नाही.'));
    }

    const databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDb.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        const transaction = request.transaction;
        if (!transaction) {
          reject(new Error('स्थानिक डेटाबेसची रचना तयार करता आली नाही.'));
          return;
        }

        const store = database.objectStoreNames.contains(STORE_NAME)
          ? transaction.objectStore(STORE_NAME)
          : database.createObjectStore(STORE_NAME, { keyPath: 'client_tx_id' });
        if (!store.indexNames.contains('scope')) {
          store.createIndex('scope', ['gram_panchayat_id', 'subdomain'], { unique: false });
        }
        if (!store.indexNames.contains('property-number')) {
          store.createIndex('property-number', ['gram_panchayat_id', 'subdomain', 'normalized_property_number'], {
            unique: true,
          });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('स्थानिक डेटाबेस उघडता आला नाही.'));
      request.onblocked = () => reject(new Error('स्थानिक डेटाबेस दुसऱ्या टॅबमध्ये उघडा आहे.'));
    }).catch((error: unknown) => {
      this.databasePromise = null;
      throw error;
    });

    this.databasePromise = databasePromise;
    return databasePromise;
  }

  private requestResult<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('स्थानिक नोंद वाचता आली नाही.'));
    });
  }

  private waitForTransaction(transaction: IDBTransaction): Promise<void> {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('स्थानिक डेटाबेस व्यवहार अयशस्वी झाला.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('स्थानिक डेटाबेस व्यवहार रद्द झाला.'));
    });
  }

  private readStoredScope(): GpScope | null {
    const stored = this.browserWindow?.localStorage.getItem(SCOPE_STORAGE_KEY);
    if (!stored) {
      return null;
    }

    try {
      const scope: unknown = JSON.parse(stored);
      if (
        typeof scope === 'object' &&
        scope !== null &&
        'gram_panchayat_id' in scope &&
        'subdomain' in scope &&
        typeof scope.gram_panchayat_id === 'string' &&
        typeof scope.subdomain === 'string'
      ) {
        return {
          gram_panchayat_id: scope.gram_panchayat_id,
          subdomain: scope.subdomain,
        };
      }
    } catch {
      this.browserWindow?.localStorage.removeItem(SCOPE_STORAGE_KEY);
    }

    return null;
  }

  private createClientTransactionId(): string {
    const cryptoApi = this.browserWindow?.crypto;
    if (!cryptoApi?.randomUUID) {
      throw new Error('या डिव्हाइसवर सुरक्षित transaction ID तयार करता येत नाही.');
    }

    return cryptoApi.randomUUID();
  }

  private readonly handleOnline = (): void => {
    this.isOnline.set(true);
    if (this.scope()) {
      void this.syncPending().catch((error: unknown) => this.recordSyncError(error));
    }
  };

  private readonly handleOffline = (): void => {
    this.isOnline.set(false);
    if (this.syncState() === 'syncing') {
      this.syncState.set('idle');
    }
  };

  private recordSyncError(error: unknown): void {
    this.syncState.set('error');
    this.syncError.set(error instanceof Error ? error.message : 'सिंक करताना अनपेक्षित त्रुटी आली.');
  }
}
