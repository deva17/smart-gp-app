import { Injectable, inject } from '@angular/core';

import type { GpScope, GpStoredRecord, GpSyncTransport } from '../core/gp-store.service';

import { SupabaseService } from './supabase.service';

interface GpStoreRow {
  tenant_slug: string;
  gram_panchayat_id: string;
  client_tx_id: string;
  collection: GpStoredRecord['collection'];
  payload: GpStoredRecord['data'];
  normalized_property_number?: string;
  revision_history?: GpStoredRecord['revision_history'];
  created_at: string;
  updated_at: string;
}

const PULL_PAGE_SIZE = 500;

@Injectable({ providedIn: 'root' })
export class SupabaseGpSyncTransportService implements GpSyncTransport {
  private readonly supabase = inject(SupabaseService).client;

  async sync(records: readonly GpStoredRecord[]): Promise<void> {
    if (records.length === 0) {
      return;
    }

    const rows: GpStoreRow[] = records.map((record) => ({
      tenant_slug: record.subdomain,
      gram_panchayat_id: record.gram_panchayat_id,
      client_tx_id: record.client_tx_id,
      collection: record.collection,
      payload: record.data,
      ...(record.normalized_property_number ? { normalized_property_number: record.normalized_property_number } : {}),
      ...(record.revision_history ? { revision_history: record.revision_history } : {}),
      created_at: record.created_at,
      updated_at: record.updated_at,
    }));

    const { error } = await this.supabase
      .from('gp_store_records')
      .upsert(rows, { onConflict: 'tenant_slug,collection,client_tx_id' });
    if (error) {
      throw new Error(this.formatSupabaseError(error));
    }
  }

  async pull(scope: GpScope): Promise<GpStoredRecord[]> {
    const records: GpStoredRecord[] = [];
    for (let offset = 0; ; offset += PULL_PAGE_SIZE) {
      const { data, error } = await this.supabase
        .from('gp_store_records')
        .select(
          'tenant_slug, gram_panchayat_id, client_tx_id, collection, payload, normalized_property_number, revision_history, created_at, updated_at',
        )
        .eq('tenant_slug', scope.subdomain)
        .order('updated_at', { ascending: true })
        .order('collection', { ascending: true })
        .order('client_tx_id', { ascending: true })
        .range(offset, offset + PULL_PAGE_SIZE - 1);
      if (error) {
        throw new Error(this.formatSupabaseError(error));
      }

      const page = (data ?? []).map((row) => {
        const record = row as unknown as GpStoreRow;
        return {
          collection: record.collection,
          data: record.payload,
          gram_panchayat_id: scope.gram_panchayat_id,
          subdomain: record.tenant_slug,
          client_tx_id: record.client_tx_id,
          synced: true,
          created_at: record.created_at,
          updated_at: record.updated_at,
          ...(record.normalized_property_number
            ? { normalized_property_number: record.normalized_property_number }
            : {}),
          ...(record.revision_history ? { revision_history: record.revision_history } : {}),
        } as GpStoredRecord;
      });
      records.push(...page);
      if (page.length < PULL_PAGE_SIZE) {
        return records;
      }
    }
  }

  private formatSupabaseError(error: { message: string; details?: string; hint?: string; code?: string }): string {
    if (
      error.code === '42703' ||
      /\b42703\b|column .* does not exist/i.test([error.message, error.details, error.hint].filter(Boolean).join(' '))
    ) {
      return 'डेटाबेसची रचना अद्ययावत आवश्यक आहे. कृपया प्रशासनाशी संपर्क साधा.';
    }

    return [error.message, error.details, error.hint, error.code ? `(${error.code})` : undefined]
      .filter(Boolean)
      .join(' · ');
  }
}
