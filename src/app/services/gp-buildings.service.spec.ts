import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { GovernmentBuildingsConfig } from '../models/government-buildings';

import { GpBuildingsService } from './gp-buildings.service';
import { SupabaseService } from './supabase.service';

describe('GpBuildingsService', () => {
  const config: GovernmentBuildingsConfig = {
    gram_panchayat_id: 'tenant-1',
    subdomain: 'baudhnagar.smartgpo.in',
    visible: true,
    title: 'शासकीय इमारती',
    subtitle: '',
    villages: [],
  };

  function provideSupabase(result: { data: unknown; error: null | { code?: string; message: string } }) {
    const single = vi.fn().mockResolvedValue(result);
    const eq = vi.fn().mockReturnValue({ single });
    const queryBuilder = { eq, single, setHeader: vi.fn() };
    queryBuilder.setHeader.mockReturnValue(queryBuilder);
    const select = vi.fn().mockReturnValue(queryBuilder);
    const upsertSelect = vi.fn().mockReturnValue({ single });
    const upsert = vi.fn().mockReturnValue({ select: upsertSelect });
    const upload = vi.fn().mockResolvedValue({ error: null });
    const getPublicUrl = vi.fn().mockReturnValue({ data: { publicUrl: 'https://storage.example.test/building.png' } });
    const storageFrom = vi.fn(() => ({ upload, getPublicUrl }));
    const client = {
      from: vi.fn(() => ({ select, upsert })),
      storage: { from: storageFrom },
    };
    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client } }],
    });
    return { client, eq, getPublicUrl, storageFrom, upsert, upload };
  }

  it('queries a fresh public record using the normalized subdomain', async () => {
    const { client, eq } = provideSupabase({ data: config, error: null });
    const service = TestBed.inject(GpBuildingsService);

    const result = await firstValueFrom(service.getPublicBuildingsBySubdomain('https://baudhnagar.smartgpo.in/'));

    expect(client.from).toHaveBeenCalledWith('gp_government_buildings');
    expect(eq).toHaveBeenCalledWith('subdomain', config.subdomain);
    expect(result.config).toMatchObject({ gram_panchayat_id: 'tenant-1', subdomain: config.subdomain });
  });

  it('upserts tenant-scoped config and rejects inline base64 photos', async () => {
    const { upsert } = provideSupabase({ data: config, error: null });
    const service = TestBed.inject(GpBuildingsService);

    const saved = await firstValueFrom(service.saveBuildingsConfig(config));
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ gram_panchayat_id: config.gram_panchayat_id, subdomain: config.subdomain }),
      { onConflict: 'gram_panchayat_id' },
    );
    expect(saved.published).toBe(true);

    const invalidConfig: GovernmentBuildingsConfig = {
      ...config,
      villages: [
        {
          id: 'village-1',
          villageName: 'बौधनगर',
          visible: true,
          buildings: [
            {
              id: 'building-1',
              categoryBadge: 'शाळा',
              buildingName: 'शाळा',
              photoUrl: 'data:image/png;base64,abc',
              visible: true,
            },
          ],
        },
      ],
    };
    await expect(firstValueFrom(service.saveBuildingsConfig(invalidConfig))).rejects.toThrow(
      'तात्पुरता फोटो URL जतन करता येत नाही',
    );
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it('uploads building photos to gp-media and returns the permanent public URL', async () => {
    const { getPublicUrl, storageFrom, upload } = provideSupabase({ data: config, error: null });
    const service = TestBed.inject(GpBuildingsService);
    const file = new File(['image'], 'school.png', { type: 'image/png' });

    const uploaded = await service.uploadBuildingPhoto('baudhnagar', file);

    expect(storageFrom).toHaveBeenCalledWith('gp-media');
    expect(upload).toHaveBeenCalledWith(
      expect.stringMatching(/^baudhnagar\/buildings\/.+\.png$/),
      file,
      expect.objectContaining({ contentType: 'image/png', upsert: false }),
    );
    expect(getPublicUrl).toHaveBeenCalledWith(uploaded.storagePath);
    expect(uploaded.publicUrl).toBe('https://storage.example.test/building.png');
  });
});
