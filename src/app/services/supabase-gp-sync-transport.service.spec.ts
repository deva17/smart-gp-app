import { TestBed } from '@angular/core/testing';

import type { GpStoredRecord } from '../core/gp-store.service';
import { SupabaseService } from './supabase.service';

import { SupabaseGpSyncTransportService } from './supabase-gp-sync-transport.service';

describe('SupabaseGpSyncTransportService', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('upserts supported GP records to the tenant-scoped table', async () => {
    const query = createQuery();
    const from = vi.fn(() => query);
    const transport = createTransport(from);
    const record = createRecord();

    await transport.sync([record]);

    expect(from).toHaveBeenCalledWith('gp_store_records');
    expect(query.upsert).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          tenant_slug: 'baudhnagar',
          gram_panchayat_id: 'gp-baudhnagar',
          collection: 'transactions',
          client_tx_id: 'tx-1',
        }),
      ],
      { onConflict: 'tenant_slug,collection,client_tx_id' },
    );
  });

  it('pulls remote records and maps them back to synced IndexedDB records', async () => {
    const record = createRecord();
    const query = createQuery({
      data: [
        {
          tenant_slug: record.subdomain,
          gram_panchayat_id: record.gram_panchayat_id,
          client_tx_id: record.client_tx_id,
          collection: record.collection,
          data: record.data,
          created_at: record.created_at,
          updated_at: record.updated_at,
        },
      ],
    });
    const transport = createTransport(vi.fn(() => query));

    await expect(transport.pull({ gram_panchayat_id: 'gp-baudhnagar', subdomain: 'baudhnagar' })).resolves.toEqual([
      expect.objectContaining({
        collection: 'transactions',
        client_tx_id: 'tx-1',
        gram_panchayat_id: 'gp-baudhnagar',
        subdomain: 'baudhnagar',
        synced: true,
      }),
    ]);
  });
});

function createTransport(from: ReturnType<typeof vi.fn>): SupabaseGpSyncTransportService {
  TestBed.configureTestingModule({
    providers: [SupabaseGpSyncTransportService, { provide: SupabaseService, useValue: { client: { from } } }],
  });
  return TestBed.inject(SupabaseGpSyncTransportService);
}

function createQuery(response: { data?: unknown[]; error?: null | { message: string } } = { error: null }) {
  const query = {
    upsert: vi.fn().mockResolvedValue({ error: response.error ?? null }),
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn().mockResolvedValue({ data: response.data ?? [], error: response.error ?? null }),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  return query;
}

function createRecord(): GpStoredRecord {
  return {
    collection: 'transactions',
    data: {
      type: 'income',
      action: 'entry',
      amount: 25,
      voucherNumber: null,
      fundId: 'gram-nidhi',
      paymentMode: 'cash',
      description: 'Test',
      transactionAt: '2026-12-01T00:00:00.000Z',
    },
    gram_panchayat_id: 'gp-baudhnagar',
    subdomain: 'baudhnagar',
    client_tx_id: 'tx-1',
    synced: false,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
  };
}
