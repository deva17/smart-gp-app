import { Injectable, inject } from '@angular/core';

import { SupabaseService } from './supabase.service';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/avif', 'image/jpeg', 'image/png', 'image/webp']);

@Injectable({ providedIn: 'root' })
export class TenantMediaService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly bucket = 'tenant-media';

  async uploadImage(
    tenantSlug: string,
    folder: 'events' | 'posts' | 'banner' | 'officials' | 'gallery',
    file: File,
  ): Promise<{ storagePath: string; publicUrl: string }> {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      throw new Error('फोटोसाठी JPEG, PNG, WebP किंवा AVIF image फाईल निवडा.');
    }
    if (file.size > MAX_IMAGE_SIZE) {
      throw new Error('फोटो ५ MB पेक्षा कमी असावा.');
    }
    const slug = tenantSlug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error('फोटो अपलोड करण्यासाठी वैध ग्रामपंचायत subdomain आवश्यक आहे.');
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const storagePath = `${slug}/${folder}/${crypto.randomUUID()}.${ext}`;

    const { error } = await this.supabase.storage
      .from(this.bucket)
      .upload(storagePath, file, { cacheControl: '3600', upsert: false });

    if (error) {
      throw new Error(`फोटो अपलोड करता आला नाही: ${this.errorMessage(error)}`);
    }

    const { data } = this.supabase.storage.from(this.bucket).getPublicUrl(storagePath);
    if (!data.publicUrl) throw new Error('अपलोड झालेल्या फोटोसाठी सार्वजनिक URL मिळाला नाही.');
    return { storagePath, publicUrl: data.publicUrl };
  }

  async deleteImage(storagePath: string): Promise<void> {
    const { error } = await this.supabase.storage.from(this.bucket).remove([storagePath]);
    if (error) throw error;
  }

  private errorMessage(error: { message: string; code?: string; details?: string; hint?: string }): string {
    return [error.message, error.code, error.details, error.hint].filter(Boolean).join(' · ');
  }
}
