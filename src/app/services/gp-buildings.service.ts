import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { from } from 'rxjs';
import type { Observable } from 'rxjs';

import type {
  GovernmentBuilding,
  GovernmentBuildingsConfig,
  GovernmentBuildingsLoadResult,
  GovernmentBuildingsSaveResult,
  GovernmentVillage,
} from '../models/government-buildings';

import { SupabaseService } from './supabase.service';

interface StoredBuildingsConfig extends GovernmentBuildingsConfig {
  subdomain: string;
}

interface UploadedBuildingPhoto {
  publicUrl: string;
  storagePath: string;
}

const DATABASE_NAME = 'smart-gp-government-buildings';
const STORE_NAME = 'government-buildings';
const STORAGE_BUCKET = 'gp-media';
const MAX_BUILDING_PHOTO_SIZE = 5 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/avif': 'avif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

@Injectable({ providedIn: 'root' })
export class GpBuildingsService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  private databasePromise: Promise<IDBDatabase> | null = null;

  getPublicBuildingsBySubdomain(subdomain: string): Observable<GovernmentBuildingsLoadResult> {
    return from(this.fetchAndCache(subdomain));
  }

  saveBuildingsConfig(config: GovernmentBuildingsConfig): Observable<GovernmentBuildingsSaveResult> {
    return from(this.saveAndCache(config));
  }

  async uploadBuildingPhoto(tenantSlug: string, file: File): Promise<UploadedBuildingPhoto> {
    const extension = IMAGE_EXTENSIONS[file.type];
    if (!extension) {
      throw new Error('फोटोसाठी JPEG, PNG, WebP किंवा AVIF image फाईल निवडा.');
    }
    if (file.size > MAX_BUILDING_PHOTO_SIZE) {
      throw new Error('इमारतीचा फोटो ५ MB पेक्षा कमी असावा.');
    }

    const slug = tenantSlug.trim().toLowerCase();
    if (!slug) {
      throw new Error('फोटो अपलोड करण्यासाठी ग्रामपंचायत ओळख उपलब्ध नाही.');
    }
    const cryptoApi = this.browserWindow?.crypto;
    if (!cryptoApi?.randomUUID) {
      throw new Error('फोटो अपलोडसाठी सुरक्षित फाईल ID तयार करता येत नाही.');
    }

    const storagePath = `${slug}/buildings/${cryptoApi.randomUUID()}.${extension}`;
    const { error } = await this.supabase.storage.from(STORAGE_BUCKET).upload(storagePath, file, {
      cacheControl: '31536000',
      contentType: file.type,
      upsert: false,
    });
    if (error) {
      throw new Error(`इमारतीचा फोटो अपलोड करता आला नाही: ${this.errorMessage(error)}`);
    }

    const { data } = this.supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
    if (!data.publicUrl) {
      throw new Error('अपलोड झालेल्या फोटोसाठी सार्वजनिक URL मिळाला नाही.');
    }

    return { publicUrl: data.publicUrl, storagePath };
  }

  private async fetchAndCache(subdomain: string): Promise<GovernmentBuildingsLoadResult> {
    const key = this.normalizeSubdomain(subdomain);
    if (!key) throw new Error('शासकीय इमारती लोड करण्यासाठी subdomain आवश्यक आहे.');

    const { data, error } = await this.supabase
      .from('gp_government_buildings')
      .select('*')
      .setHeader('Cache-Control', 'no-cache')
      .eq('subdomain', key)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return { config: null, fromCache: false };
      try {
        const cached = await this.readLocal(key);
        if (cached) {
          return {
            config: this.parseConfig(cached),
            fromCache: true,
            message: `सर्व्हरवरील डेटा लोड झाला नाही; या डिव्हाइसवरील शेवटचा जतन केलेला डेटा दाखवत आहोत. ${this.errorMessage(error)}`,
          };
        }
      } catch (cacheError) {
        throw new Error(
          `शासकीय इमारतींचा API आणि IndexedDB cache दोन्ही उपलब्ध नाहीत. API: ${this.errorMessage(error)}; IndexedDB: ${this.errorMessage(cacheError)}`,
          { cause: cacheError },
        );
      }
      throw new Error(`शासकीय इमारती लोड करता आल्या नाहीत: ${this.errorMessage(error)}`);
    }

    if (!data) return { config: null, fromCache: false };
    const config = this.parseConfig(data);
    try {
      await this.writeLocal(config);
      return { config, fromCache: false };
    } catch (cacheError) {
      return {
        config,
        fromCache: false,
        message: `डेटाबेसमधून नवीन डेटा लोड झाला; IndexedDB cache जतन झाली नाही: ${this.errorMessage(cacheError)}`,
      };
    }
  }

  private async saveAndCache(config: GovernmentBuildingsConfig): Promise<GovernmentBuildingsSaveResult> {
    const subdomain = this.normalizeSubdomain(config.subdomain);
    if (!config.gram_panchayat_id || !subdomain) {
      throw new Error('ग्रामपंचायत ID आणि subdomain आवश्यक आहेत.');
    }
    if (!this.isValidVillages(config.villages)) {
      throw new Error('गाव आणि इमारतींची माहिती योग्य स्वरूपात नाही.');
    }
    if (this.hasTemporaryPhoto(config.villages)) {
      throw new Error('तात्पुरता फोटो URL जतन करता येत नाही. फोटो आधी gp-media storage मध्ये अपलोड करा.');
    }

    const payload: GovernmentBuildingsConfig = {
      ...config,
      subdomain,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.supabase
      .from('gp_government_buildings')
      .upsert(payload, { onConflict: 'gram_panchayat_id' })
      .select('*')
      .single();

    if (error) {
      try {
        await this.writeLocal(payload);
        return {
          published: false,
          localCached: true,
          message: `Save API अयशस्वी; बदल फक्त या डिव्हाइसवर जतन झाले: ${this.errorMessage(error)}`,
        };
      } catch (cacheError) {
        throw new Error(
          `Save API आणि IndexedDB fallback अयशस्वी. API: ${this.errorMessage(error)}; IndexedDB: ${this.errorMessage(cacheError)}`,
          { cause: cacheError },
        );
      }
    }

    const savedConfig = data ? this.parseConfig(data) : payload;
    try {
      await this.writeLocal(savedConfig);
      return { published: true, localCached: true };
    } catch (cacheError) {
      return {
        published: true,
        localCached: false,
        message: `डेटाबेसमध्ये प्रकाशित झाले; IndexedDB cache जतन झाली नाही: ${this.errorMessage(cacheError)}`,
      };
    }
  }

  private readLocal(subdomain: string): Promise<StoredBuildingsConfig | null> {
    const key = this.normalizeSubdomain(subdomain);
    return this.openDatabase().then(
      (database) =>
        new Promise<StoredBuildingsConfig | null>((resolve, reject) => {
          const transaction = database.transaction(STORE_NAME, 'readonly');
          const request = transaction.objectStore(STORE_NAME).get(key) as IDBRequest<StoredBuildingsConfig | undefined>;
          request.onsuccess = () => resolve(request.result ?? null);
          request.onerror = () => reject(request.error ?? new Error('IndexedDB मधून इमारतींचा डेटा वाचता आला नाही.'));
        }),
    );
  }

  private writeLocal(config: GovernmentBuildingsConfig): Promise<void> {
    const record: StoredBuildingsConfig = {
      ...config,
      subdomain: this.normalizeSubdomain(config.subdomain),
    };
    return this.openDatabase().then(
      (database) =>
        new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(STORE_NAME, 'readwrite');
          transaction.objectStore(STORE_NAME).put(record);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () =>
            reject(transaction.error ?? new Error('IndexedDB मध्ये इमारतींचा डेटा जतन करता आला नाही.'));
          transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB व्यवहार रद्द झाला.'));
        }),
    );
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (this.databasePromise) return this.databasePromise;
    const indexedDb = this.browserWindow?.indexedDB;
    if (!indexedDb) return Promise.reject(new Error('या browser मध्ये IndexedDB उपलब्ध नाही.'));

    this.databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDb.open(DATABASE_NAME, 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: 'subdomain' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        this.databasePromise = null;
        reject(request.error ?? new Error('IndexedDB सुरू करता आली नाही.'));
      };
      request.onblocked = () => reject(new Error('IndexedDB upgrade दुसऱ्या tab मुळे थांबले आहे.'));
    });
    return this.databasePromise;
  }

  private normalizeSubdomain(value: string): string {
    const cleaned =
      value
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .split('/')[0]
        ?.replace(/\.$/, '') ?? '';
    return cleaned && !cleaned.includes('.') ? `${cleaned}.smartgpo.in` : cleaned;
  }

  private parseConfig(value: unknown): GovernmentBuildingsConfig {
    if (!this.isRecord(value)) {
      throw new Error('डेटाबेसमधील शासकीय इमारतींचा डेटा योग्य स्वरूपात नाही.');
    }
    const gramPanchayatId = value['gram_panchayat_id'];
    const subdomain = value['subdomain'];
    const visible = value['visible'];
    const title = value['title'];
    const subtitle = value['subtitle'];
    const villages = value['villages'];
    const updatedAt = value['updated_at'];
    if (
      typeof gramPanchayatId !== 'string' ||
      typeof subdomain !== 'string' ||
      typeof visible !== 'boolean' ||
      typeof title !== 'string' ||
      typeof subtitle !== 'string' ||
      !this.isValidVillages(villages)
    ) {
      throw new Error('डेटाबेसमधील शासकीय इमारतींचा डेटा योग्य स्वरूपात नाही.');
    }
    return {
      gram_panchayat_id: gramPanchayatId,
      subdomain: this.normalizeSubdomain(subdomain),
      visible,
      title,
      subtitle,
      villages,
      updated_at: typeof updatedAt === 'string' ? updatedAt : undefined,
    };
  }

  private isValidVillages(value: unknown): value is GovernmentVillage[] {
    if (!Array.isArray(value)) return false;
    return value.every((village: unknown) => {
      if (!this.isRecord(village)) return false;
      const buildings = village['buildings'];
      const settlementLabel = village['settlementLabel'];
      return (
        typeof village['id'] === 'string' &&
        typeof village['villageName'] === 'string' &&
        typeof village['visible'] === 'boolean' &&
        (typeof settlementLabel === 'undefined' || typeof settlementLabel === 'string') &&
        Array.isArray(buildings) &&
        buildings.every((building: unknown) => {
          if (!this.isRecord(building)) return false;
          const settlement = building['settlement'];
          return (
            typeof building['id'] === 'string' &&
            typeof building['categoryBadge'] === 'string' &&
            typeof building['buildingName'] === 'string' &&
            typeof building['photoUrl'] === 'string' &&
            typeof building['visible'] === 'boolean' &&
            (typeof settlement === 'undefined' || typeof settlement === 'string')
          );
        })
      );
    });
  }

  private hasTemporaryPhoto(villages: GovernmentVillage[]): boolean {
    return villages.some((village) =>
      village.buildings.some((building: GovernmentBuilding) => /^(data:|blob:)/i.test(building.photoUrl.trim())),
    );
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private errorMessage(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'object' && error !== null && 'message' in error) {
      const supabaseError = error as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown };
      return [supabaseError.message, supabaseError.code, supabaseError.details, supabaseError.hint]
        .filter((part): part is string => typeof part === 'string' && part.length > 0)
        .join(' · ');
    }
    return String(error);
  }
}
