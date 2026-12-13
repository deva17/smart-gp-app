import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class TenantMediaService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly bucket = 'tenant-media';

  async uploadImage(
    tenantSlug: string,
    folder: 'events' | 'posts' | 'banner' | 'officials' | 'gallery',
    file: File,
  ): Promise<{ storagePath: string; publicUrl: string }> {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const storagePath = `${tenantSlug}/${folder}/${crypto.randomUUID()}.${ext}`;

    const { error } = await this.supabase.storage
      .from(this.bucket)
      .upload(storagePath, file, { cacheControl: '3600', upsert: false });

    if (error) throw error;

    const { data } = this.supabase.storage.from(this.bucket).getPublicUrl(storagePath);
    return { storagePath, publicUrl: data.publicUrl };
  }

  async deleteImage(storagePath: string): Promise<void> {
    const { error } = await this.supabase.storage.from(this.bucket).remove([storagePath]);
    if (error) throw error;
  }
}
