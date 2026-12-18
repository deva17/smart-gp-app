import { Component, inject, Input, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  callOutline,
  headsetOutline,
  homeOutline,
  locationOutline,
  logInOutline,
  mailOutline,
  personOutline,
  sendOutline,
  timeOutline,
} from 'ionicons/icons';

import type { PublicWebsiteConfig, WebsiteFooterConfig } from '../models/tenant-site-config';
import type { TranslationKey } from '../i18n/translations';
import { LanguageService } from '../services/language.service';

interface SocialItem {
  key: keyof WebsiteFooterConfig['socialLinks'];
  label: string;
  mark: string;
}

@Component({
  selector: 'app-gp-portal-footer',
  standalone: true,
  templateUrl: './gp-portal-footer.component.html',
  styleUrl: './gp-portal-footer.component.scss',
  imports: [IonIcon],
})
export class GpPortalFooterComponent {
  @Input({ required: true }) website!: PublicWebsiteConfig;

  readonly language = inject(LanguageService);
  readonly newsletterEmail = signal('');
  readonly newsletterMessage = signal('');

  readonly socialItems: SocialItem[] = [
    { key: 'facebook', label: 'Facebook', mark: 'f' },
    { key: 'twitter', label: 'X', mark: 'X' },
    { key: 'youtube', label: 'YouTube', mark: '▶' },
    { key: 'instagram', label: 'Instagram', mark: '◎' },
    { key: 'whatsapp', label: 'WhatsApp', mark: 'wa' },
  ];
  private readonly defaultQuickLinks: Record<string, { label: string; key: TranslationKey }> = {
    home: { label: 'मुख्य पृष्ठ व डॅशबोर्ड', key: 'footerLinkHome' },
    about: { label: 'ग्रामपंचायत विषयी व इतिहास', key: 'footerLinkAbout' },
    services: { label: 'आपले सरकार सेवा केंद्र', key: 'footerLinkServices' },
    development: { label: 'विकास कामे व चालू योजना', key: 'footerLinkDevelopment' },
    tax: { label: 'मालमत्ता कर व नमुना ८ शोध', key: 'footerLinkTax' },
    notices: { label: 'जाहीर सूचना व ठराव', key: 'footerLinkNotices' },
    charter: { label: 'नागरिक सनद (Citizen Charter)', key: 'footerLinkCharter' },
  };
  private readonly defaultSchemeLinks: Record<string, { label: string; key: TranslationKey }> = {
    'pmay-g': { label: 'प्रधानमंत्री आवास योजना (PMAY-G)', key: 'footerSchemeHousing' },
    'jal-jeevan': { label: 'जलजीवन मिशन — हर घर नल', key: 'footerSchemeWater' },
    'finance-commission': { label: '१५ वा वित्त आयोग विकास निधी', key: 'footerSchemeFinance' },
    'swachh-bharat': { label: 'स्वच्छ भारत मिशन (ग्रामीण)', key: 'footerSchemeClean' },
    mgnregs: { label: 'रोजगार हमी योजना (MGNREGS)', key: 'footerSchemeEmployment' },
    registrations: { label: 'जन्म, मृत्यू व विवाह नोंदणी', key: 'footerSchemeRegistration' },
    rti: { label: 'माहितीचा अधिकार (RTI 2005)', key: 'footerSchemeRti' },
  };

  constructor() {
    addIcons({
      callOutline,
      headsetOutline,
      homeOutline,
      locationOutline,
      logInOutline,
      mailOutline,
      personOutline,
      sendOutline,
      timeOutline,
    });
  }

  get footer(): WebsiteFooterConfig {
    return this.website.footer;
  }

  gpName(): string {
    const tenant = this.website.tenant;
    const name =
      this.localized(tenant.name) ||
      this.localized(tenant.villageName) ||
      this.localized(tenant.welcomeTitle) ||
      this.language.translate('panchayat');
    const panchayat = this.language.translate('panchayat');
    return name.startsWith('ग्रामपंचायत') || name.startsWith('ग्राम पंचायत') ? name : `${panchayat} ${name}`;
  }

  locationSummary(): string {
    return [
      this.localized(this.website.tenant.panchayatSamiti),
      this.localized(this.website.tenant.district),
      this.localized(this.website.tenant.state),
    ]
      .filter(Boolean)
      .join(', ');
  }

  officeAddress(): string {
    const configured = this.footer.officeAddress.trim();
    if (configured && !this.isDefaultOfficeAddress(configured)) return configured;
    return [this.language.translate('panchayatOffice'), this.gpName(), this.locationSummary()]
      .filter(Boolean)
      .join(', ');
  }

  newsletterTitle(): string {
    return !this.footer.newsletterTitle.trim() || this.footer.newsletterTitle.trim() === 'महत्त्वाच्या सूचना व अपडेट्स मिळवा'
      ? this.language.translate('newsletterTitle')
      : this.footer.newsletterTitle;
  }

  officeHours(): string {
    return !this.footer.officeHours.trim() ||
      this.footer.officeHours.trim() === 'सोमवार ते शनिवार: सकाळी १०:०० ते सायंकाळी ५:४५'
      ? this.language.translate('defaultOfficeHours')
      : this.footer.officeHours;
  }

  taglineBadge(): string {
    return this.footer.taglineBadge.trim() === 'डिजिटल ग्रामपंचायत उपक्रम | ISO 9001:2015'
      ? this.language.translate('defaultTaglineBadge')
      : this.footer.taglineBadge;
  }

  poweredByText(): string {
    return this.footer.poweredByText.trim() === 'विकसित व तांत्रिक सहाय्य: स्मार्ट जीपी (SmartGPO)'
      ? this.language.translate('defaultPoweredBy')
      : this.footer.poweredByText || this.language.translate('defaultPoweredBy');
  }

  linkLabel(collection: 'quickLinks' | 'schemeLinks', id: string, label: string): string {
    const defaultLink = (collection === 'quickLinks' ? this.defaultQuickLinks : this.defaultSchemeLinks)[id];
    return defaultLink && defaultLink.label === label ? this.language.translate(defaultLink.key) : label || '—';
  }

  email(): string {
    return this.footer.email.trim() || `gp.${this.website.tenant.slug}@smartgpo.in`;
  }

  officerName(): string {
    const configured = this.footer.officerName.trim();
    if (configured) return configured;
    const officer = this.officer();
    return officer?.name.trim() || '—';
  }

  officerDesignation(): string {
    const configured = this.footer.officerDesignation.trim();
    if (configured && configured !== 'ग्रामपंचायत अधिकारी') return configured;
    const officer = this.officer();
    return officer?.designation.trim() || this.language.translate('gramPanchayatOfficer');
  }

  copyrightText(): string {
    const configured = this.footer.copyrightText.trim();
    if (configured) return configured;
    const year = new Intl.NumberFormat(
      this.language.currentLanguage() === 'mr' ? 'mr-IN' : `${this.language.currentLanguage()}-IN`,
    ).format(new Date().getFullYear());
    const location = [this.localized(this.website.tenant.panchayatSamiti), this.localized(this.website.tenant.district)]
      .filter(Boolean)
      .join(', ');
    return `© ${year} ${this.gpName()}${location ? `, ${location}` : ''}.`;
  }

  visibleSocials(): SocialItem[] {
    return this.socialItems.filter((item) => this.footer.socialLinks[item.key].trim());
  }

  isExternal(url: string): boolean {
    return /^https?:\/\//i.test(url.trim());
  }

  subscribe(event: SubmitEvent): void {
    event.preventDefault();
    if (!this.newsletterEmail().trim()) {
      this.newsletterMessage.set(this.language.translate('emailPlaceholder'));
      return;
    }

    this.newsletterMessage.set(this.language.translate('subscribe'));
  }

  private localized(value: { mr: string; hi: string; en: string }): string {
    return this.language.localize(value).trim();
  }

  private isDefaultOfficeAddress(address: string): boolean {
    const tenant = this.website.tenant;
    const defaultAddress = [
      'ग्रामपंचायत कार्यालय',
      tenant.name.mr.trim() || tenant.villageName.mr.trim(),
      tenant.panchayatSamiti.mr.trim(),
      tenant.district.mr.trim(),
      tenant.state.mr.trim(),
    ]
      .filter(Boolean)
      .join(', ');
    return address === defaultAddress;
  }

  private officer() {
    const people = [...this.website.gpStaff, ...this.website.gpOfficeBearers];
    return (
      people.find((person) => person.designation.includes('ग्रामपंचायत अधिकारी')) ??
      people.find((person) => person.designation.trim()) ??
      people[0]
    );
  }
}
