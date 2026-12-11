export type DashboardTone = 'blue' | 'green' | 'orange' | 'purple' | 'red' | 'teal';

export interface DashboardItem {
  title: string;
  icon: string;
  tone: DashboardTone;
}

export interface SummaryCard {
  label: string;
  value: string;
  icon: string;
  tone: DashboardTone;
}

export interface DashboardSection {
  id: string;
  type: 'services' | 'quick-actions';
  eyebrow: string;
  title: string;
  enabled: boolean;
  items: DashboardItem[];
}

export interface TenantSiteConfig {
  slug: string;
  name: string;
  subtitle: string;
  villageName: string;
  welcomeTitle: string;
  welcomeMessage: string;
  announcement: {
    label: string;
    title: string;
  };
  summaryCards: SummaryCard[];
  sections: DashboardSection[];
}

export type HostContext =
  | { mode: 'admin' }
  | { mode: 'mobile' }
  | { mode: 'tenant'; tenantSlug: string }
  | { mode: 'unrecognized'; hostname: string };
