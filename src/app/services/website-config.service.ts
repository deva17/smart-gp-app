import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { catchError, from, map, of, switchMap, throwError } from 'rxjs';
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
    return this.tenantContent.getPublicWebsiteConfig(subdomain).pipe(
      switchMap((website) => {
        if (website) return of(website);
        return from(this.readLocal(subdomain)).pipe(
          map((record) => (record ? this.tenantContent.toPublicWebsiteConfig(record.website) : null)),
        );
      }),
      catchError((apiError: unknown) =>
        from(this.readLocal(subdomain)).pipe(
          switchMap((record) =>
            record
              ? of(this.tenantContent.toPublicWebsiteConfig(record.website))
              : throwError(() => apiError),
          ),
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

  saveWebsiteConfig(
    gpId: string,
    subdomain: string,
    config: WebsiteConfig,
    userId?: string,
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

        return this.tenantContent.saveWebsiteManagerConfig(persistedConfig, scopedConfig, userId).pipe(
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
          catchError((apiError: unknown) =>
            from(this.writeLocal(website)).pipe(
              map(() => ({
                published: false,
                localCached: true,
                message: `Save API अयशस्वी; बदल फक्त या डिव्हाइसवर जतन झाले: ${this.errorMessage(apiError)}`,
              })),
              catchError((storageError: unknown) =>
                throwError(
                  () =>
                    new Error(
                      `Save API आणि IndexedDB fallback अयशस्वी. API: ${this.errorMessage(apiError)}; IndexedDB: ${this.errorMessage(storageError)}`,
                    ),
                ),
              ),
            ),
          ),
        );
      }),
    );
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
    return String(error);
  }
}
