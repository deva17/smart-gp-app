import type { LocalizedText } from './language';
import type { WebsiteConfig } from './website-config.model';
export type {
  CitizenServiceItem,
  FixedStatsConfig,
  GpOfficeBearer,
  GpStaffMember,
  OverviewCard,
  WebsiteBannerItem,
  WebsiteConfig,
  WebsiteFieldType,
  WebsiteFooterConfig,
  WebsiteFooterLink,
  WebsiteManagerConfig,
  WebsitePersonItem,
  WebsiteSection,
  WebsiteSectionField,
  WebsiteSectionKey,
} from './website-config.model';

export type DashboardTone = 'blue' | 'green' | 'orange' | 'purple' | 'red' | 'teal';

export interface DashboardItem {
  title: LocalizedText;
  icon: string;
  tone: DashboardTone;
}

export interface SummaryCard {
  label: LocalizedText;
  value: string;
  icon: string;
  tone: DashboardTone;
}

export interface DashboardSection {
  id: string;
  type: 'services' | 'quick-actions';
  eyebrow: LocalizedText;
  title: LocalizedText;
  enabled: boolean;
  items: DashboardItem[];
}

export interface TenantBannerSlide {
  imageUrl: string;
  title: LocalizedText;
  message: LocalizedText;
}

export interface TenantBanner {
  enabled: boolean;
  slides: TenantBannerSlide[];
  websiteManager?: WebsiteConfig;
}

export type WebsiteManagerData = WebsiteConfig;

export interface TenantStatisticCard {
  id: string;
  label: LocalizedText;
  value: string;
  imageUrl: string;
  icon: string;
}

export interface TenantStatistics {
  enabled: boolean;
  title: LocalizedText;
  source: string;
  cards: TenantStatisticCard[];
}

export interface CertificateService {
  id: string;
  title: string;
  description?: string;
  icon: string;
  timeline: string;
  fee: string;
  documents: string[];
  portalUrl: string;
}

export interface CitizenProfile {
  id: string;
  name: string;
  role: string;
  photoUrl: string;
  phone: string;
}

export interface CitizenPortalContent {
  certificateServices: CertificateService[];
  administrativeOfficials: CitizenProfile[];
  panchayatOfficials: CitizenProfile[];
  staff: CitizenProfile[];
}

export interface TenantSiteConfig {
  id?: string;
  domain?: string;
  slug: string;
  name: LocalizedText;
  subtitle: LocalizedText;
  villageName: LocalizedText;
  panchayatSamiti: LocalizedText;
  district: LocalizedText;
  state: LocalizedText;
  welcomeTitle: LocalizedText;
  welcomeMessage: LocalizedText;
  banner: TenantBanner;
  statistics: TenantStatistics;
  citizenPortal: CitizenPortalContent;
  announcement: {
    label: LocalizedText;
    title: LocalizedText;
  };
  summaryCards: SummaryCard[];
  sections: DashboardSection[];
}

export interface PublicWebsiteConfig extends WebsiteManagerData {
  tenant: TenantSiteConfig;
}

export type HostContext =
  | { mode: 'admin' }
  | { mode: 'mobile' }
  | { mode: 'tenant'; tenantSlug: string }
  | { mode: 'unrecognized'; hostname: string };

export type GlobalRole = 'super_admin' | 'operator';
export type EventStatus = 'upcoming' | 'completed' | 'cancelled';
export type PostCategory = 'event_recap' | 'notice' | 'news' | 'scheme';

export interface UserProfile {
  id: string;
  email: string | null;
  full_name: string;
  mobile_number: string | null;
  avatar_url: string | null;
  global_role: GlobalRole;
  is_active: boolean;
}

export interface TenantOperatorAssignment {
  id: string;
  tenant_id: string;
  role: 'operator' | 'tenant_admin';
  cashbook_role: 'officer' | 'samanya_operator' | 'pani_operator' | null;
  allowed_modules: string[];
  is_active: boolean;
  tenant: {
    id: string;
    slug: string;
    domain: string;
    name: LocalizedText;
    village_name: LocalizedText;
  };
}

export interface VillageEvent {
  id: string;
  tenant_id: string;
  title: LocalizedText;
  description: LocalizedText;
  location: LocalizedText;
  status: EventStatus;
  starts_at: string;
  ends_at: string | null;
  cover_image_url: string | null;
  is_published: boolean;
  is_featured: boolean;
  created_at?: string;
}

export interface VillagePost {
  id: string;
  tenant_id: string;
  event_id: string | null;
  category: PostCategory;
  title: LocalizedText;
  body: LocalizedText;
  cover_image_url: string | null;
  is_published: boolean;
  published_at: string;
}

export interface MediaAsset {
  id: string;
  tenant_id: string;
  entity_type: 'event' | 'post' | 'gallery' | 'branding';
  entity_id: string | null;
  storage_path: string;
  public_url: string;
  caption: LocalizedText;
  sort_order: number;
}
