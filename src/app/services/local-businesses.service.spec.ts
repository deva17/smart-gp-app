import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import type { LocalBusinessRecord } from '../models/local-business';

import { LocalBusinessesService } from './local-businesses.service';
import { SupabaseService } from './supabase.service';

describe('LocalBusinessesService', () => {
  function provideSupabase(result: { data: unknown; error: null | { message: string } }) {
    const queryBuilder = {
      setHeader: vi.fn(),
      eq: vi.fn(),
      order: vi.fn().mockResolvedValue(result),
    };
    queryBuilder.setHeader.mockReturnValue(queryBuilder);
    queryBuilder.eq.mockReturnValue(queryBuilder);
    const select = vi.fn().mockReturnValue(queryBuilder);
    const single = vi.fn().mockResolvedValue(result);
    const upsertSelect = vi.fn().mockReturnValue({ single });
    const upsert = vi.fn().mockReturnValue({ select: upsertSelect });
    const deleteEq = vi.fn().mockResolvedValue(result);
    const deleteQuery = { eq: deleteEq };
    const deleteRecord = vi.fn().mockReturnValue(deleteQuery);
    const upload = vi.fn().mockResolvedValue({ error: null });
    const getPublicUrl = vi.fn().mockReturnValue({ data: { publicUrl: 'https://storage.example.test/shop.jpg' } });
    const storageFrom = vi.fn(() => ({ upload, getPublicUrl }));
    const client = {
      from: vi.fn(() => ({ select, upsert, delete: deleteRecord })),
      storage: { from: storageFrom },
    };

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client } }],
    });

    return { client, deleteEq, deleteRecord, getPublicUrl, queryBuilder, single, storageFrom, upsert, upload };
  }

  const record: LocalBusinessRecord = {
    id: 'business-1',
    gram_panchayat_id: 'tenant-1',
    subdomain: 'baudhnagar.smartgpo.in',
    category: 'कृषी व खते',
    business_name: 'जय किसान',
    subtitle: '',
    contact_number: '',
    address_or_ward: '',
    photo_url: '',
    valid_until: null,
    visible: true,
    sort_order: 0,
    updated_at: '2026-01-01T00:00:00.000Z',
  };

  it('fetches visible businesses by subdomain and filters entries whose validity has expired', async () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const expired = { ...record, id: 'expired', valid_until: yesterday.toISOString().slice(0, 10) };
    const { client, queryBuilder } = provideSupabase({ data: [record, expired], error: null });
    const service = TestBed.inject(LocalBusinessesService);

    const businesses = await service.getPublicBusinessesBySubdomain('https://baudhnagar.smartgpo.in/');

    expect(client.from).toHaveBeenCalledWith('gp_local_businesses');
    expect(queryBuilder.eq).toHaveBeenNthCalledWith(1, 'subdomain', record.subdomain);
    expect(queryBuilder.eq).toHaveBeenNthCalledWith(2, 'visible', true);
    expect(queryBuilder.order).toHaveBeenCalledWith('sort_order', { ascending: true });
    expect(businesses.map((item) => item.id)).toEqual(['business-1']);
  });

  it('upserts tenant listings, normalizes optional text, and uploads selected photos to gp-media', async () => {
    const { getPublicUrl, storageFrom, upsert, upload } = provideSupabase({ data: record, error: null });
    const service = TestBed.inject(LocalBusinessesService);
    const selectedPhoto = new File(['image'], 'front shop.jpg', { type: 'image/jpeg' });

    await service.saveBusiness({ ...record, selectedPhoto });

    expect(storageFrom).toHaveBeenCalledWith('gp-media');
    expect(upload).toHaveBeenCalledWith(
      expect.stringMatching(/^tenant-1\/businesses\/\d+-front-shop\.jpg$/),
      selectedPhoto,
      expect.objectContaining({ contentType: 'image/jpeg', upsert: false }),
    );
    expect(getPublicUrl).toHaveBeenCalled();
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: record.id,
        gram_panchayat_id: record.gram_panchayat_id,
        subtitle: '—',
        contact_number: '—',
        address_or_ward: '—',
        photo_url: 'https://storage.example.test/shop.jpg',
      }),
      { onConflict: 'id' },
    );
  });

  it('loads all tenant records for admins and deletes by record ID', async () => {
    const { client, deleteEq, queryBuilder } = provideSupabase({ data: [record], error: null });
    const service = TestBed.inject(LocalBusinessesService);

    await service.getAdminBusinesses(record.gram_panchayat_id);
    await service.deleteBusiness(record.id);

    expect(client.from).toHaveBeenCalledWith('gp_local_businesses');
    expect(queryBuilder.eq).toHaveBeenCalledWith('gram_panchayat_id', record.gram_panchayat_id);
    expect(deleteEq).toHaveBeenCalledWith('id', record.id);
  });
});
