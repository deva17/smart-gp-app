import type { LocalizedText } from './language';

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

export interface WebsiteFooterLink {
  id: string;
  label: string;
  url: string;
  visible: boolean;
}

export interface WebsiteFooterConfig {
  visible: boolean;
  showNewsletter: boolean;
  newsletterTitle: string;
  helplineNumbers: string;
  officeHours: string;
  officeAddress: string;
  email: string;
  officerName: string;
  officerDesignation: string;
  taglineBadge: string;
  socialLinks: {
    facebook: string;
    twitter: string;
    youtube: string;
    instagram: string;
    whatsapp: string;
  };
  quickLinks: WebsiteFooterLink[];
  schemeLinks: WebsiteFooterLink[];
  copyrightText: string;
  poweredByText: string;
}

export function createDefaultWebsiteFooterConfig(tenant?: {
  slug?: string;
  name?: LocalizedText;
  villageName?: LocalizedText;
  panchayatSamiti?: LocalizedText;
  district?: LocalizedText;
  state?: LocalizedText;
}): WebsiteFooterConfig {
  const gpName = tenant?.name?.mr?.trim() || tenant?.villageName?.mr?.trim() || '';
  const locality = [
    gpName,
    tenant?.panchayatSamiti?.mr?.trim(),
    tenant?.district?.mr?.trim(),
    tenant?.state?.mr?.trim(),
  ].filter(Boolean);
  const slug = tenant?.slug?.trim().toLowerCase() || '';

  return {
    visible: true,
    showNewsletter: true,
    newsletterTitle: 'महत्त्वाच्या सूचना व अपडेट्स मिळवा',
    helplineNumbers: '०७१८०-२२४४५५ | +९१ ९७६४९०२८१२',
    officeHours: 'सोमवार ते शनिवार: सकाळी १०:०० ते सायंकाळी ५:४५',
    officeAddress: ['ग्रामपंचायत कार्यालय', ...locality].join(', '),
    email: slug ? `gp.${slug}@smartgpo.in` : '',
    officerName: '',
    officerDesignation: 'ग्रामपंचायत अधिकारी',
    taglineBadge: 'डिजिटल ग्रामपंचायत उपक्रम | ISO 9001:2015',
    socialLinks: { facebook: '', twitter: '', youtube: '', instagram: '', whatsapp: '' },
    quickLinks: [
      { id: 'home', label: 'मुख्य पृष्ठ व डॅशबोर्ड', url: '#site-home', visible: true },
      { id: 'about', label: 'ग्रामपंचायत विषयी व इतिहास', url: '#about', visible: true },
      { id: 'services', label: 'आपले सरकार सेवा केंद्र', url: 'https://aaplesarkar.mahaonline.gov.in/', visible: true },
      { id: 'development', label: 'विकास कामे व चालू योजना', url: '#development', visible: true },
      { id: 'tax', label: 'मालमत्ता कर व नमुना ८ शोध', url: '#tax-section-title', visible: true },
      { id: 'notices', label: 'जाहीर सूचना व ठराव', url: '#announcements', visible: true },
      { id: 'charter', label: 'नागरिक सनद (Citizen Charter)', url: '#citizen-services', visible: true },
    ],
    schemeLinks: [
      { id: 'pmay-g', label: 'प्रधानमंत्री आवास योजना (PMAY-G)', url: 'https://pmayg.nic.in/', visible: true },
      { id: 'jal-jeevan', label: 'जलजीवन मिशन — हर घर नल', url: 'https://jaljeevanmission.gov.in/', visible: true },
      {
        id: 'finance-commission',
        label: '१५ वा वित्त आयोग विकास निधी',
        url: 'https://egramswaraj.gov.in/',
        visible: true,
      },
      {
        id: 'swachh-bharat',
        label: 'स्वच्छ भारत मिशन (ग्रामीण)',
        url: 'https://swachhbharatmission.gov.in/',
        visible: true,
      },
      { id: 'mgnregs', label: 'रोजगार हमी योजना (MGNREGS)', url: 'https://nrega.nic.in/', visible: true },
      { id: 'registrations', label: 'जन्म, मृत्यू व विवाह नोंदणी', url: '#citizen-services', visible: true },
      { id: 'rti', label: 'माहितीचा अधिकार (RTI 2005)', url: 'https://rti.gov.in/', visible: true },
    ],
    copyrightText: '',
    poweredByText: 'विकसित व तांत्रिक सहाय्य: स्मार्ट जीपी (SmartGPO)',
  };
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
  footer: WebsiteFooterConfig;
}

export type WebsiteManagerConfig = WebsiteConfig;
