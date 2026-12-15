import { TestBed } from '@angular/core/testing';

import type { GpStoredRecord } from './gp-store.service';
import { GP_SYNC_TRANSPORT, GpStoreService } from './gp-store.service';

describe('GpStoreService pendingSyncCount', () => {
  it('counts unsynced records only for the active gram panchayat', async () => {
    TestBed.configureTestingModule({ providers: [GpStoreService] });
    const store = TestBed.inject(GpStoreService);
    store.scope.set({ gram_panchayat_id: 'gp-1', subdomain: 'gp-one' });
    vi.spyOn(store, 'listRecords').mockResolvedValue([
      {
        collection: 'transactions',
        data: {
          type: 'income',
          action: 'entry',
          amount: 10,
          voucherNumber: null,
          fundId: 'general',
          paymentMode: 'cash',
          description: 'Test',
          transactionAt: '2026-01-01T00:00:00.000Z',
        },
        gram_panchayat_id: 'gp-1',
        subdomain: 'gp-one',
        client_tx_id: 'pending-1',
        synced: false,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      {
        collection: 'transactions',
        data: {
          type: 'income',
          action: 'entry',
          amount: 20,
          voucherNumber: null,
          fundId: 'general',
          paymentMode: 'cash',
          description: 'Test',
          transactionAt: '2026-01-01T00:00:00.000Z',
        },
        gram_panchayat_id: 'gp-1',
        subdomain: 'gp-one',
        client_tx_id: 'synced-1',
        synced: true,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      {
        collection: 'transactions',
        data: {
          type: 'income',
          action: 'entry',
          amount: 30,
          voucherNumber: null,
          fundId: 'general',
          paymentMode: 'cash',
          description: 'Test',
          transactionAt: '2026-01-01T00:00:00.000Z',
        },
        gram_panchayat_id: 'gp-2',
        subdomain: 'gp-two',
        client_tx_id: 'pending-2',
        synced: false,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ] satisfies GpStoredRecord[]);

    await expect(store.pendingSyncCount()).resolves.toBe(1);
  });
});

describe('GpStoreService remote hydration', () => {
  it('awaits the remote pull before scope selection resolves', async () => {
    const transport = {
      sync: vi.fn().mockResolvedValue(undefined),
      pull: vi.fn().mockResolvedValue([]),
    };
    TestBed.configureTestingModule({
      providers: [GpStoreService, { provide: GP_SYNC_TRANSPORT, useValue: transport }],
    });
    const store = TestBed.inject(GpStoreService);
    vi.spyOn(store, 'listRecords').mockResolvedValue([]);
    store.isOnline.set(true);

    await store.setScope({ gram_panchayat_id: 'gp-baudhnagar', subdomain: 'baudhnagar' });

    expect(transport.pull).toHaveBeenCalledWith({ gram_panchayat_id: 'gp-baudhnagar', subdomain: 'baudhnagar' });
  });
});
