import { Component, Input, signal } from '@angular/core';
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

  readonly newsletterEmail = signal('');
  readonly newsletterMessage = signal('');

  readonly socialItems: SocialItem[] = [
    { key: 'facebook', label: 'Facebook', mark: 'f' },
    { key: 'twitter', label: 'X', mark: 'X' },
    { key: 'youtube', label: 'YouTube', mark: '▶' },
    { key: 'instagram', label: 'Instagram', mark: '◎' },
    { key: 'whatsapp', label: 'WhatsApp', mark: 'wa' },
  ];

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
      'ग्रामपंचायत';
    return name.startsWith('ग्रामपंचायत') ? name : `ग्रामपंचायत ${name}`;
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
    if (configured) return configured;
    return ['ग्रामपंचायत कार्यालय', this.gpName(), this.locationSummary()].filter(Boolean).join(', ');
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
    if (configured) return configured;
    const officer = this.officer();
    return officer?.designation.trim() || 'ग्रामपंचायत अधिकारी';
  }

  copyrightText(): string {
    const configured = this.footer.copyrightText.trim();
    if (configured) return configured;
    const year = new Intl.NumberFormat('mr-IN').format(new Date().getFullYear());
    const location = [this.localized(this.website.tenant.panchayatSamiti), this.localized(this.website.tenant.district)]
      .filter(Boolean)
      .join(', ');
    return `© ${year} ${this.gpName()}${location ? `, ${location}` : ''}. सर्व हक्क सुरक्षित.`;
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
      this.newsletterMessage.set('कृपया वैध ई-मेल टाका.');
      return;
    }

    this.newsletterMessage.set('ई-मेल सदस्यता सेवा सध्या जोडलेली नाही.');
  }

  private localized(value: { mr: string; hi: string; en: string }): string {
    return value.mr.trim() || value.hi.trim() || value.en.trim();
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
