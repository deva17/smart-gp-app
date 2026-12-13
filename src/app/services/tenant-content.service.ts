import { Injectable, inject } from '@angular/core';
import { from, map } from 'rxjs';
import type { Observable } from 'rxjs';

import type { TenantSiteConfig } from '../models/tenant-site-config';
import { SupabaseService } from './supabase.service';

export type TenantSummary = Pick<TenantSiteConfig, 'id' | 'slug' | 'name' | 'villageName'>;

@Injectable({ providedIn: 'root' })
export class TenantContentService {
  private readonly supabase = inject(SupabaseService).client;

  listTenants(): Observable<TenantSummary[]> {
    return from(
      this.supabase
        .from('tenants')
        .select('id, slug, name, village_name')
        .eq('is_active', true)
        .order('slug', { ascending: true }),
    ).pipe(
      map(({ data, error }) => {
        if (error) throw error;
        return (data ?? []).map((row) => ({
          id: row.id,
          slug: row.slug,
          name: row.name,
          villageName: row.village_name,
        }));
      }),
    );
  }

  getTenantConfig(slug: string): Observable<TenantSiteConfig | null> {
    return from(
      this.supabase
        .from('tenants')
        .select(
          `id, slug, name, subtitle, village_name,
           config:tenant_site_configs(
             panchayat_samiti, district, state,
             welcome_title, welcome_message, announcement,
             banner, statistics, citizen_portal, summary_cards, sections
           )`,
        )
        .eq('slug', slug)
        .eq('is_active', true)
        .maybeSingle(),
    ).pipe(
      map(({ data, error }) => {
        if (error) throw error;
        if (!data) return null;

        const cfg = Array.isArray(data.config) ? data.config[0] : data.config;
        if (!cfg) return null;

        return {
          id: data.id,
          slug: data.slug,
          name: data.name,
          subtitle: data.subtitle,
          villageName: data.village_name,
          panchayatSamiti: cfg.panchayat_samiti,
          district: cfg.district,
          state: cfg.state,
          welcomeTitle: cfg.welcome_title,
          welcomeMessage: cfg.welcome_message,
          announcement: cfg.announcement,
          banner: cfg.banner,
          statistics: cfg.statistics,
          citizenPortal: cfg.citizen_portal,
          summaryCards: cfg.summary_cards ?? [],
          sections: cfg.sections ?? [],
        } as TenantSiteConfig;
      }),
    );
  }

  saveTenantConfig(config: TenantSiteConfig, userId?: string, updateTenantIdentity = false): Observable<void> {
    if (!config.id) {
      throw new Error('Missing tenant id');
    }

    const saveTask = async (): Promise<void> => {
      const { error: cfgError } = await this.supabase
        .from('tenant_site_configs')
        .update({
          panchayat_samiti: config.panchayatSamiti,
          district: config.district,
          state: config.state,
          welcome_title: config.welcomeTitle,
          welcome_message: config.welcomeMessage,
          announcement: config.announcement,
          banner: config.banner,
          statistics: config.statistics,
          citizen_portal: config.citizenPortal,
          summary_cards: config.summaryCards,
          sections: config.sections,
          updated_by: userId ?? null,
        })
        .eq('tenant_id', config.id!);

      if (cfgError) throw cfgError;

      // Only super_admin can update public.tenants (enforced by RLS)
      if (updateTenantIdentity) {
        const { error: tenantError } = await this.supabase
          .from('tenants')
          .update({
            name: config.name,
            subtitle: config.subtitle,
            village_name: config.villageName,
          })
          .eq('id', config.id!);
        if (tenantError) throw tenantError;
      }
    };

    return from(saveTask());
  }
}
