import { Injectable, inject } from '@angular/core';

import type { LocalBusinessRecord } from '../models/local-business';

import { SupabaseService } from './supabase.service';

const STORAGE_BUCKET = 'gp-media';
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/avif', 'image/jpeg', 'image/png', 'image/webp']);

@Injectable({ providedIn: 'root' })
export class LocalBusinessesService {
  private readonly supabase = inject(SupabaseService).client;

  async getPublicBusinessesBySubdomain(subdomain: string): Promise<LocalBusinessRecord[]> {
    const lookup = this.normalizeSubdomain(subdomain);
    if (!lookup) throw new Error('स्थानिक व्यवसाय लोड करण्यासाठी subdomain आवश्यक आहे.');

    const { data, error } = await this.supabase
      .from('gp_local_businesses')
      .select('*')
      .setHeader('Cache-Control', 'no-cache')
      .eq('subdomain', lookup)
      .eq('visible', true)
      .order('sort_order', { ascending: true });

    if (error) {
      throw new Error(`स्थानिक व्यवसाय लोड करता आले नाहीत: ${this.errorMessage(error)}`);
    }

    const today = this.today();
    return (data ?? [])
      .filter((record) => !record.valid_until || record.valid_until >= today)
      .map((record) => ({
        ...record,
        category: this.normalizeText(record.category),
        business_name: this.normalizeText(record.business_name),
        subtitle: this.normalizeText(record.subtitle),
        contact_number: this.normalizeText(record.contact_number),
        address_or_ward: this.normalizeText(record.address_or_ward),
        photo_url: record.photo_url.trim() || '',
        selectedPhoto: null,
      }));
  }

  async getAdminBusinesses(gpId: string): Promise<LocalBusinessRecord[]> {
    if (!gpId.trim()) throw new Error('व्यवसाय लोड करण्यासाठी ग्रामपंचायत ID आवश्यक आहे.');

    const { data, error } = await this.supabase
      .from('gp_local_businesses')
      .select('*')
      .eq('gram_panchayat_id', gpId)
      .order('sort_order', { ascending: true });

    if (error) {
      throw new Error(`व्यवसाय व्यवस्थापनासाठी नोंदी लोड करता आल्या नाहीत: ${this.errorMessage(error)}`);
    }

    return (data ?? []).map((record) => ({ ...record, selectedPhoto: null }));
  }

  async saveBusiness(record: LocalBusinessRecord): Promise<LocalBusinessRecord> {
    if (!record.gram_panchayat_id.trim() || !this.normalizeSubdomain(record.subdomain)) {
      throw new Error('ग्रामपंचायत ID आणि subdomain आवश्यक आहेत.');
    }
    if (!record.category.trim() || !record.business_name.trim()) {
      throw new Error('व्यवसायाचा प्रकार आणि नाव भरणे आवश्यक आहे.');
    }

    let photoUrl = record.photo_url.trim();
    if (record.selectedPhoto) {
      photoUrl = await this.uploadBusinessPhoto(record.gram_panchayat_id, record.selectedPhoto);
    }
    if (/^(blob:|data:)/i.test(photoUrl)) {
      throw new Error('तात्पुरता फोटो URL जतन करता येत नाही. फोटो आधी gp-media storage मध्ये अपलोड करा.');
    }

    const payload = {
      id: record.id,
      gram_panchayat_id: record.gram_panchayat_id,
      subdomain: this.normalizeSubdomain(record.subdomain),
      category: this.normalizeText(record.category),
      business_name: this.normalizeText(record.business_name),
      subtitle: this.normalizeText(record.subtitle),
      contact_number: this.normalizeText(record.contact_number),
      address_or_ward: this.normalizeText(record.address_or_ward),
      photo_url: this.normalizeText(photoUrl),
      valid_until: record.valid_until || null,
      visible: record.visible,
      sort_order: record.sort_order,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.supabase
      .from('gp_local_businesses')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single();

    if (error) {
      throw new Error(`व्यवसाय जतन करता आला नाही: ${this.errorMessage(error)}`);
    }
    if (!data) throw new Error('व्यवसाय जतन झाला, पण database कडून नोंद परत मिळाली नाही.');

    return { ...data, selectedPhoto: null };
  }

  async deleteBusiness(id: string): Promise<void> {
    if (!id.trim()) throw new Error('हटवण्यासाठी व्यवसायाची ID आवश्यक आहे.');

    const { error } = await this.supabase.from('gp_local_businesses').delete().eq('id', id);
    if (error) {
      throw new Error(`व्यवसाय हटवता आला नाही: ${this.errorMessage(error)}`);
    }
  }

  private async uploadBusinessPhoto(gpId: string, file: File): Promise<string> {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      throw new Error('फोटोसाठी JPEG, PNG, WebP किंवा AVIF image फाईल निवडा.');
    }
    if (file.size > MAX_PHOTO_SIZE) {
      throw new Error('व्यवसायाचा फोटो ५ MB पेक्षा कमी असावा.');
    }

    const safeName =
      file.name
        .trim()
        .replace(/[^a-zA-Z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'photo';
    const storagePath = `${gpId}/businesses/${Date.now()}-${safeName}`;
    const { error } = await this.supabase.storage.from(STORAGE_BUCKET).upload(storagePath, file, {
      cacheControl: '31536000',
      contentType: file.type,
      upsert: false,
    });

    if (error) {
      throw new Error(`व्यवसायाचा फोटो अपलोड करता आला नाही: ${this.errorMessage(error)}`);
    }

    const { data } = this.supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
    if (!data.publicUrl) throw new Error('अपलोड झालेल्या फोटोसाठी सार्वजनिक URL मिळाला नाही.');
    return data.publicUrl;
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

  private normalizeText(value: string): string {
    return value.trim() || '—';
  }

  private today(): string {
    const date = new Date();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  private errorMessage(error: { message: string; code?: string; details?: string; hint?: string }): string {
    return [error.message, error.code, error.details, error.hint].filter(Boolean).join(' · ') || 'अज्ञात Supabase त्रुटी.';
  }
}
