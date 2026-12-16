import { TestBed } from '@angular/core/testing';

import type { GpStoredRecord } from '../core/gp-store.service';

import { SupabaseGpSyncTransportService } from './supabase-gp-sync-transport.service';
import { SupabaseService } from './supabase.service';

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
          payload: record.data,
        }),
      ],
      { onConflict: 'tenant_slug,collection,client_tx_id' },
    );
  });

  it('upserts tour, schedule, and finance report records', async () => {
    const query = createQuery();
    const transport = createTransport(vi.fn(() => query));
    const record = createRecord();

    await transport.sync([
      { ...record, collection: 'tours', data: { visitedAt: '2026-12-01', purpose: 'Inspection' } },
      { ...record, collection: 'schedules', data: { title: 'Meeting', startsAt: '2026-12-05T10:00:00.000Z' } },
      {
        ...record,
        collection: 'financeReports',
        data: {
          financialYear: '2026-27',
          boundGrant: 10,
          unboundGrant: 20,
          interestReceived: 0,
          asskPayment: 0,
          otherPayment: 0,
        },
      },
    ]);

    expect(query.upsert).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ collection: 'tours' }),
        expect.objectContaining({ collection: 'schedules' }),
        expect.objectContaining({ collection: 'financeReports' }),
      ]),
      { onConflict: 'tenant_slug,collection,client_tx_id' },
    );
  });

  it('pulls remote records and maps them back to synced IndexedDB records', async () => {
    const record = createRecord();
    const query = createQuery({
      data: [
        {
          tenant_slug: record.subdomain,
          gram_panchayat_id: 'tenant-database-id',
          client_tx_id: record.client_tx_id,
          collection: record.collection,
          payload: record.data,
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
    expect(query.select).toHaveBeenCalledWith(expect.stringContaining('payload'));
    expect(query.select.mock.calls[0][0]).not.toMatch(/\bdata\b/);
  });

  it('fetches all pages instead of truncating tenants at the Supabase row limit', async () => {
    const record = createRecord();
    const rows = Array.from({ length: 501 }, (_unused, index) => ({
      tenant_slug: record.subdomain,
      gram_panchayat_id: record.gram_panchayat_id,
      client_tx_id: `tx-${index}`,
      collection: record.collection,
      payload: record.data,
      created_at: record.created_at,
      updated_at: record.updated_at,
    }));
    const query = createQuery({ data: rows });
    const transport = createTransport(vi.fn(() => query));

    await expect(transport.pull({ gram_panchayat_id: 'gp-baudhnagar', subdomain: 'baudhnagar' })).resolves.toHaveLength(
      501,
    );
    expect(query.range).toHaveBeenNthCalledWith(1, 0, 499);
    expect(query.range).toHaveBeenNthCalledWith(2, 500, 999);
  });

  it('replaces raw missing-column PostgREST errors with a safe Marathi message', async () => {
    const query = createQuery({
      error: { code: '42703', message: 'column gp_store_records.normalized_property_number does not exist' },
    });
    const transport = createTransport(vi.fn(() => query));

    let message = '';
    try {
      await transport.pull({ gram_panchayat_id: 'gp-baudhnagar', subdomain: 'baudhnagar' });
    } catch (error) {
      message = error instanceof Error ? error.message : '';
    }

    expect(message).toBe('डेटाबेसची रचना अद्ययावत आवश्यक आहे. कृपया प्रशासनाशी संपर्क साधा.');
    expect(message).not.toContain('42703');
    expect(message).not.toContain('normalized_property_number');
  });
});

function createTransport(from: ReturnType<typeof vi.fn>): SupabaseGpSyncTransportService {
  TestBed.configureTestingModule({
    providers: [SupabaseGpSyncTransportService, { provide: SupabaseService, useValue: { client: { from } } }],
  });
  return TestBed.inject(SupabaseGpSyncTransportService);
}

function createQuery(
  response: { data?: unknown[]; error?: null | { message: string; code?: string } } = { error: null },
) {
  const query = {
    upsert: vi.fn().mockResolvedValue({ error: response.error ?? null }),
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    range: vi.fn((start: number, end: number) =>
      Promise.resolve({
        data: (response.data ?? []).slice(start, end + 1),
        error: response.error ?? null,
      }),
    ),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockReturnValue(query);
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
