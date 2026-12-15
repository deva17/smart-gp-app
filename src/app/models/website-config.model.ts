export interface WebsiteBannerItem {
  id: string;
  imageUrl: string;
  caption: string;
  order: number;
  visible?: boolean;
  storagePath?: string;
}

export interface OverviewCard {
  id: string;
  label: string;
  value: string;
  icon: string;
  visible: boolean;
}

export interface CitizenServiceItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  visible: boolean;
}

export interface WebsitePersonItem {
  id: string;
  photoUrl: string;
  name: string;
  designation: string;
  visible: boolean;
}

export interface GpOfficeBearer extends WebsitePersonItem {
  mobile: string;
}

export interface GpStaffMember extends WebsitePersonItem {
  mobile: string;
}

export interface FixedStatsConfig {
  visible: boolean;
}

export type WebsiteSectionKey = 'overview' | 'citizenServices' | 'onlineTax' | 'officials' | 'announcements';
export type WebsiteFieldType = 'text' | 'number' | 'percentage';

export interface WebsiteSectionField {
  id: string;
  label: string;
  type: WebsiteFieldType;
  value: string;
  optional: boolean;
}

export interface WebsiteSection {
  key: WebsiteSectionKey;
  title: string;
  visible: boolean;
  fields: WebsiteSectionField[];
}

export interface WebsiteConfig {
  gram_panchayat_id: string;
  subdomain: string;
  banners: WebsiteBannerItem[];
  overviewCards: OverviewCard[];
  citizenServices: CitizenServiceItem[];
  fixedStats: FixedStatsConfig;
  adminOfficers: WebsitePersonItem[];
  gpOfficeBearers: GpOfficeBearer[];
  gpStaff: GpStaffMember[];
  sections: WebsiteSection[];
}
