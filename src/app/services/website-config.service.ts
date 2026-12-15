import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { EMPTY, catchError, concat, from, ignoreElements, map, of, switchMap, throwError } from 'rxjs';
import type { Observable } from 'rxjs';

import type { PublicWebsiteConfig, TenantSiteConfig, WebsiteConfig } from '../models/tenant-site-config';

import { TenantContentService } from './tenant-content.service';

interface StoredWebsiteConfig {
  gram_panchayat_id: string;
  subdomain: string;
  website: PublicWebsiteConfig;
}

export interface WebsiteConfigSaveResult {
  published: boolean;
  localCached: boolean;
  message?: string;
}

const DATABASE_NAME = 'smart-gp-website-config';
const STORE_NAME = 'website-configs';

@Injectable({ providedIn: 'root' })
export class WebsiteConfigService {
  private readonly tenantContent = inject(TenantContentService);
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  private databasePromise: Promise<IDBDatabase> | null = null;

  getWebsiteConfig(subdomain: string): Observable<PublicWebsiteConfig | null> {
    return this.tenantContent.getWebsiteManagerConfig(subdomain).pipe(
      switchMap((website) =>
        website
          ? of(website)
          : from(this.readLocal(subdomain)).pipe(map((record) => record?.website ?? null)),
      ),
      catchError((apiError: unknown) =>
        from(this.readLocal(subdomain)).pipe(
          map((record) => record?.website ?? null),
          catchError((storageError: unknown) =>
            throwError(
              () =>
                new Error(
                  `वेबसाइट API आणि स्थानिक IndexedDB दोन्ही उपलब्ध नाहीत. API: ${this.errorMessage(apiError)}; IndexedDB: ${this.errorMessage(storageError)}`,
                ),
            ),
          ),
        ),
      ),
    );
  }

  getPublicWebsiteConfig(subdomain: string): Observable<PublicWebsiteConfig | null> {
    const freshWebsite = this.tenantContent.getWebsiteManagerConfig(subdomain).pipe(
      switchMap((website) =>
        website
          ? concat(
              of(this.tenantContent.toPublicWebsiteConfig(website)),
              from(this.writeLocal(website)).pipe(
                ignoreElements(),
                catchError((error: unknown) =>
                  throwError(
                    () =>
                      new Error(
                        `नवीन वेबसाइट डेटा मिळाला; IndexedDB cache अद्ययावत करता आली नाही: ${this.errorMessage(error)}`,
                      ),
                  ),
                ),
              ),
            )
          : of(null),
      ),
    );

    return from(this.readLocal(subdomain).catch(() => null)).pipe(
      switchMap((record) =>
        concat(
          record ? of(this.tenantContent.toPublicWebsiteConfig(record.website)) : EMPTY,
          freshWebsite,
        ),
      ),
    );
  }

  saveWebsiteConfig(
    gpId: string,
    subdomain: string,
    config: WebsiteConfig,
    userId?: string,
    saveGlobalAdministrativeOfficials = false,
  ): Observable<WebsiteConfigSaveResult> {
    return this.getWebsiteConfig(subdomain).pipe(
      switchMap((current) => {
        if (!current) {
          return throwError(() => new Error('या subdomain साठी ग्रामपंचायत वेबसाइट उपलब्ध नाही.'));
        }
        if (current.tenant.id !== gpId) {
          return throwError(() => new Error('ग्रामपंचायत ID आणि subdomain जुळत नाहीत.'));
        }

        const scopedConfig: WebsiteConfig = {
          ...config,
          gram_panchayat_id: gpId,
          subdomain: current.subdomain,
        };
        this.assertPermanentImageUrls(scopedConfig);
        const website: PublicWebsiteConfig = {
          ...scopedConfig,
          tenant: {
            ...current.tenant,
            banner: {
              ...current.tenant.banner,
              websiteManager: scopedConfig,
            },
          },
        };
        const persistedConfig = {
          ...current.tenant,
          banner: {
            ...current.tenant.banner,
            websiteManager: scopedConfig,
          },
        } satisfies TenantSiteConfig;

        return this.tenantContent.saveWebsiteManagerConfig(
          persistedConfig,
          scopedConfig,
          userId,
          saveGlobalAdministrativeOfficials,
        ).pipe(
          switchMap(() =>
            from(this.writeLocal(website)).pipe(
              map(() => ({ published: true, localCached: true })),
              catchError((cacheError: unknown) =>
                of({
                  published: true,
                  localCached: false,
                  message: `डेटाबेसमध्ये प्रकाशित झाले; IndexedDB cache जतन झाली नाही: ${this.errorMessage(cacheError)}`,
                }),
              ),
            ),
          ),
        );
      }),
    );
  }

  private assertPermanentImageUrls(config: WebsiteConfig): void {
    const imageUrls = [
      ...config.banners.map((banner) => banner.imageUrl),
      ...config.adminOfficers.map((person) => person.photoUrl),
      ...config.gpOfficeBearers.map((person) => person.photoUrl),
      ...config.gpStaff.map((person) => person.photoUrl),
    ];
    if (imageUrls.some((url) => /^(blob:|data:)/i.test(url.trim()))) {
      throw new Error('तात्पुरता फोटो URL जतन करता येत नाही. फोटो आधी Supabase Storage मध्ये अपलोड करा.');
    }
  }

  private readLocal(subdomain: string): Promise<StoredWebsiteConfig | null> {
    const key = this.normalizeSubdomain(subdomain);
    return this.openDatabase().then(
      (database) =>
        new Promise<StoredWebsiteConfig | null>((resolve, reject) => {
          const transaction = database.transaction(STORE_NAME, 'readonly');
          const request = transaction.objectStore(STORE_NAME).get(key) as IDBRequest<StoredWebsiteConfig | undefined>;
          request.onsuccess = () => resolve(request.result ?? null);
          request.onerror = () => reject(request.error ?? new Error('IndexedDB मधून वेबसाइट config वाचता आली नाही.'));
        }),
    );
  }

  private writeLocal(website: PublicWebsiteConfig): Promise<void> {
    const record: StoredWebsiteConfig = {
      gram_panchayat_id: website.gram_panchayat_id,
      subdomain: this.normalizeSubdomain(website.subdomain),
      website,
    };
    return this.openDatabase().then(
      (database) =>
        new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(STORE_NAME, 'readwrite');
          transaction.objectStore(STORE_NAME).put(record);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB मध्ये वेबसाइट config जतन करता आली नाही.'));
          transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB व्यवहार रद्द झाला.'));
        }),
    );
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (this.databasePromise) return this.databasePromise;
    const indexedDb = this.browserWindow?.indexedDB;
    if (!indexedDb) {
      return Promise.reject(new Error('या browser मध्ये IndexedDB उपलब्ध नाही.'));
    }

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
      request.onblocked = () => reject(new Error('IndexedDB database upgrade दुसऱ्या tab मुळे थांबले आहे.'));
    });
    return this.databasePromise;
  }

  private normalizeSubdomain(value: string): string {
    return value.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0]?.replace(/\.$/, '') ?? '';
  }

  private errorMessage(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'object' && error !== null && 'message' in error) {
      const supabaseError = error as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown };
      return [
        supabaseError.message,
        supabaseError.code,
        supabaseError.details,
        supabaseError.hint,
      ]
        .filter((part): part is string => typeof part === 'string' && part.length > 0)
        .join(' · ');
    }
    return String(error);
  }
}
