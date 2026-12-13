import { Injectable, inject } from '@angular/core';
import type { EventStatus, MediaAsset, VillageEvent, VillagePost } from '../models/tenant-site-config';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class EventsPostsService {
  private readonly supabase = inject(SupabaseService).client;

  async listEvents(tenantId: string, options?: { publishedOnly?: boolean; status?: EventStatus }): Promise<VillageEvent[]> {
    let query = this.supabase
      .from('events')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('starts_at', { ascending: false });

    if (options?.publishedOnly) query = query.eq('is_published', true);
    if (options?.status) query = query.eq('status', options.status);

    const { data, error } = await query;
    if (error) throw error;
    return (data as VillageEvent[]) ?? [];
  }

  async saveEvent(
    payload: Omit<VillageEvent, 'id' | 'created_at'> & { id?: string },
    userId?: string,
  ): Promise<VillageEvent> {
    if (payload.id) {
      const { id, ...fields } = payload;
      const { data, error } = await this.supabase
        .from('events')
        .update({ ...fields, updated_by: userId ?? null })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;
      return data as VillageEvent;
    }

    const { data, error } = await this.supabase
      .from('events')
      .insert({ ...payload, created_by: userId ?? null, updated_by: userId ?? null })
      .select('*')
      .single();
    if (error) throw error;
    return data as VillageEvent;
  }

  async deleteEvent(eventId: string): Promise<void> {
    const { error } = await this.supabase.from('events').delete().eq('id', eventId);
    if (error) throw error;
  }

  async listPosts(tenantId: string, publishedOnly = false): Promise<VillagePost[]> {
    let query = this.supabase
      .from('posts')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('published_at', { ascending: false });

    if (publishedOnly) query = query.eq('is_published', true);

    const { data, error } = await query;
    if (error) throw error;
    return (data as VillagePost[]) ?? [];
  }

  async savePost(payload: Omit<VillagePost, 'id'> & { id?: string }, userId?: string): Promise<VillagePost> {
    if (payload.id) {
      const { id, ...fields } = payload;
      const { data, error } = await this.supabase
        .from('posts')
        .update({ ...fields, updated_by: userId ?? null })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;
      return data as VillagePost;
    }

    const { data, error } = await this.supabase
      .from('posts')
      .insert({ ...payload, created_by: userId ?? null, updated_by: userId ?? null })
      .select('*')
      .single();
    if (error) throw error;
    return data as VillagePost;
  }

  async deletePost(postId: string): Promise<void> {
    const { error } = await this.supabase.from('posts').delete().eq('id', postId);
    if (error) throw error;
  }

  async listMediaAssets(tenantId: string, entityType: MediaAsset['entity_type'], entityId: string): Promise<MediaAsset[]> {
    const { data, error } = await this.supabase
      .from('media_assets')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return (data as MediaAsset[]) ?? [];
  }

  async addMediaAsset(asset: Omit<MediaAsset, 'id'>, userId?: string): Promise<MediaAsset> {
    const { data, error } = await this.supabase
      .from('media_assets')
      .insert({ ...asset, uploaded_by: userId ?? null })
      .select('*')
      .single();
    if (error) throw error;
    return data as MediaAsset;
  }
}
