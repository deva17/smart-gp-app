import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AuthService } from '../core/auth.service';
import { GpStoreService } from '../core/gp-store.service';
import { SupabaseService } from './supabase.service';

import { TenDayCashbookService } from './ten-day-cashbook.service';

describe('TenDayCashbookService', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('scopes an operator upsert and normalizes blank optional text', async () => {
    const query = createQuery();
    const service = createService({
      query,
      role: 'samanya_operator',
      trusted: true,
    });

    await service.saveSubmission({
      fundType: 'samanya',
      monthKey: '2026-12',
      slotKey: '1-10',
      receiptRange: ' ',
      collections: { building: { previous: 10, current: 20 } },
      bankDeposits: [{ date: '2026-12-10', amount: 25, referenceNumber: '', description: '' }],
      expenses: [],
    });

    expect(query.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        tenant_slug: 'baudhnagar',
        gram_panchayat_id: 'gp-baudhnagar',
        fund_type: 'samanya',
        receipt_range: '—',
        bank_deposits: [
          {
            date: '2026-12-10',
            amount: 25,
            referenceNumber: '—',
            description: '—',
          },
        ],
      }),
      { onConflict: 'tenant_slug,fund_type,month_key,slot_key' },
    );
    expect(service.savedMessage()).toContain('जतन झाली');
  });

  it('does not allow editable metadata alone to authorize a cashbook write', async () => {
    const query = createQuery();
    const service = createService({ query, role: null, trusted: false });

    await expect(
      service.saveSubmission({
        fundType: 'samanya',
        monthKey: '2026-12',
        slotKey: '1-10',
        receiptRange: '',
        collections: {},
        bankDeposits: [],
        expenses: [],
      }),
    ).rejects.toThrow('प्रवेश अधिकाऱ्याने मंजूर केलेला नाही');
    expect(query.upsert).not.toHaveBeenCalled();
  });

  it('surfaces the exact Supabase RLS error details', async () => {
    const query = createQuery({
      message: 'new row violates row-level security policy',
      details: 'cashbook role is not assigned',
      code: '42501',
    });
    const service = createService({
      query,
      role: 'pani_operator',
      trusted: true,
    });

    await expect(
      service.saveSubmission({
        fundType: 'pani',
        monthKey: '2026-12',
        slotKey: '11-20',
        receiptRange: '',
        collections: {},
        bankDeposits: [],
        expenses: [],
      }),
    ).rejects.toThrow('new row violates row-level security policy · cashbook role is not assigned · (42501)');
  });
});

function createService({
  query,
  role,
  trusted,
}: {
  query: ReturnType<typeof createQuery>;
  role: 'samanya_operator' | 'pani_operator' | null;
  trusted: boolean;
}): TenDayCashbookService {
  TestBed.configureTestingModule({
    providers: [
      TenDayCashbookService,
      {
        provide: GpStoreService,
        useValue: { scope: signal({ gram_panchayat_id: 'gp-baudhnagar', subdomain: 'baudhnagar' }) },
      },
      {
        provide: AuthService,
        useValue: {
          assignedCashbookRole: signal(role),
          hasTrustedCashbookRole: signal(trusted),
          hasFullAdminAccess: signal(false),
          user: () => ({ id: 'operator-1' }),
        },
      },
      { provide: SupabaseService, useValue: { client: { from: vi.fn(() => query) } } },
    ],
  });
  return TestBed.inject(TenDayCashbookService);
}

function createQuery(error: { message: string; details?: string; code?: string } | null = null) {
  const query = {
    upsert: vi.fn().mockResolvedValue({ error }),
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn().mockResolvedValue({ data: [], error: null }),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  return query;
}
