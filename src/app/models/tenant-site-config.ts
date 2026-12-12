import type { LocalizedText } from './language';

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
}

export interface TenantSiteConfig {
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
  announcement: {
    label: LocalizedText;
    title: LocalizedText;
  };
  summaryCards: SummaryCard[];
  sections: DashboardSection[];
}

export type HostContext =
  | { mode: 'admin' }
  | { mode: 'mobile' }
  | { mode: 'tenant'; tenantSlug: string }
  | { mode: 'unrecognized'; hostname: string };
