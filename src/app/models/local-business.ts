export interface LocalBusinessRecord {
  id: string;
  gram_panchayat_id: string;
  subdomain: string;
  category: string;
  business_name: string;
  subtitle: string;
  contact_number: string;
  address_or_ward: string;
  photo_url: string;
  valid_until: string | null;
  visible: boolean;
  sort_order: number;
  updated_at: string;
  selectedPhoto?: File | null;
  photoPreviewUrl?: string;
}
