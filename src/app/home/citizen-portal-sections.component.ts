import { Component, Input, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBadge,
  IonButton,
  IonCard,
  IonCol,
  IonContent,
  IonGrid,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonModal,
  IonRow,
  IonToast,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowForwardOutline,
  callOutline,
  cardOutline,
  cashOutline,
  checkmarkCircleOutline,
  documentOutline,
  documentTextOutline,
  downloadOutline,
  heartOutline,
  openOutline,
  personOutline,
  ribbonOutline,
  receiptOutline,
  searchOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';

import type {
  CertificateService,
  CitizenPortalContent,
  CitizenProfile,
  WebsiteSection,
  WebsiteSectionField,
  WebsiteSectionKey,
} from '../models/tenant-site-config';
import { LanguageService } from '../services/language.service';

interface ApplicationStatusResult {
  label: string;
  detail: string;
  color: 'warning' | 'success' | 'medium';
}

interface PropertyTaxResult {
  propertyId: string;
  houseTax: string;
  waterTax: string;
  note: string;
}

const TAX_LOOKUP: Record<string, Pick<PropertyTaxResult, 'houseTax' | 'waterTax'>> = {
  'GP-DEMO-01': { houseTax: '—', waterTax: '—' },
};

const PLACEHOLDER_AVATAR =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 140'%3E%3Crect width='120' height='140' fill='%23EAF3EE'/%3E%3Ccircle cx='60' cy='48' r='23' fill='%230F4C3A' opacity='.25'/%3E%3Cpath d='M18 132c3-29 20-45 42-45s39 16 42 45' fill='%230F4C3A' opacity='.25'/%3E%3C/svg%3E";

@Component({
  selector: 'app-citizen-portal-sections',
  standalone: true,
  templateUrl: './citizen-portal-sections.component.html',
  styleUrls: ['./citizen-portal-sections.component.scss'],
  imports: [
    FormsModule,
    IonBadge,
    IonButton,
    IonCard,
    IonCol,
    IonContent,
    IonGrid,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonModal,
    IonRow,
    IonToast,
  ],
})
export class CitizenPortalSectionsComponent {
  @Input({ required: true }) content!: CitizenPortalContent;
  @Input() websiteSections?: WebsiteSection[];
  @Input() tenantName = '';
  @Input() taluka = '';
  @Input() district = '';
  @Input() searchQuery = '';

  readonly language = inject(LanguageService);
  readonly placeholderAvatar = PLACEHOLDER_AVATAR;
  readonly showAllCertificates = signal(false);
  readonly selectedCertificate = signal<CertificateService | null>(null);
  readonly certificateModalOpen = signal(false);
  readonly toastOpen = signal(false);
  readonly toastMessage = signal('');
  readonly applicationToken = signal('');
  readonly applicationResult = signal<ApplicationStatusResult | null>(null);
  readonly propertyId = signal('');
  readonly propertyTaxResult = signal<PropertyTaxResult | null>(null);

  constructor() {
    addIcons({
      alertCircleOutline,
      arrowForwardOutline,
      callOutline,
      cardOutline,
      cashOutline,
      checkmarkCircleOutline,
      documentOutline,
      documentTextOutline,
      downloadOutline,
      heartOutline,
      openOutline,
      personOutline,
      ribbonOutline,
      receiptOutline,
      searchOutline,
      shieldCheckmarkOutline,
    });
  }

  get visibleCertificateServices(): CertificateService[] {
    const services = this.content?.certificateServices ?? [];
    const query = this.searchQuery.trim().toLocaleLowerCase();
    if (query) {
      return services.filter((service) =>
        [service.title, service.description ?? ''].some((value) => value.toLocaleLowerCase().includes(query)),
      );
    }

    return this.showAllCertificates() ? services : services.slice(0, 8);
  }

  get localLeadershipProfiles(): CitizenProfile[] {
    return [...(this.content?.panchayatOfficials ?? []), ...(this.content?.staff ?? [])];
  }

  leadershipLocation(): string {
    return [
      this.tenantName.trim() || 'ग्रामपंचायत',
      this.taluka.trim() ? `${this.language.translate('talukaAbbreviation')} ${this.taluka.trim()}` : '',
      this.district.trim() ? `${this.language.translate('districtAbbreviation')} ${this.district.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }

  roleBadgeClass(profile: CitizenProfile): string {
    const role = profile.role.trim();
    if (role.includes('उपसरपंच')) return 'leader-role-badge role-deputy';
    if (role.includes('सरपंच')) return 'leader-role-badge role-sarpanch';
    if (role.includes('ग्रामपंचायत अधिकारी')) return 'leader-role-badge role-officer';
    return 'leader-role-badge role-staff';
  }

  localizedRole(profile: CitizenProfile): string {
    const role = profile.role.trim();
    if (role.includes('उपसरपंच')) return this.language.translate('deputySarpanch');
    if (role.includes('सरपंच')) return this.language.translate('sarpanch');
    if (role.includes('ग्रामपंचायत अधिकारी')) return this.language.translate('gramPanchayatOfficer');
    return role || '—';
  }

  phoneLabel(profile: CitizenProfile): string {
    const digits = profile.phone.replace(/\D/g, '');
    if (!digits) return '—';
    const nationalNumber = digits.startsWith('91') && digits.length > 10 ? digits.slice(2) : digits.replace(/^0/, '');
    if (nationalNumber.length !== 10) return '—';
    return `+91 ${nationalNumber}`;
  }

  phoneHref(profile: CitizenProfile): string {
    return `tel:${this.phoneLabel(profile).replace(/\s/g, '')}`;
  }

  hasPhoneNumber(profile: CitizenProfile): boolean {
    return this.phoneLabel(profile) !== '—';
  }

  isWebsiteSectionVisible(key: WebsiteSectionKey): boolean {
    return this.websiteSections === undefined || this.websiteSections.some((section) => section.key === key);
  }

  websiteSectionTitle(key: WebsiteSectionKey, fallback: string): string {
    return this.websiteSections?.find((section) => section.key === key)?.title ?? fallback;
  }

  websiteSectionFields(key: WebsiteSectionKey): WebsiteSectionField[] {
    return this.websiteSections?.find((section) => section.key === key)?.fields ?? [];
  }

  websiteFieldValue(field: WebsiteSectionField): string {
    const value = field.value.trim();
    if (!value) return '—';
    return field.type === 'percentage' ? `${value}%` : value;
  }

  toggleCertificateList(): void {
    this.showAllCertificates.update((showAll) => !showAll);
  }

  openCertificate(service: CertificateService): void {
    this.selectedCertificate.set(service);
    this.certificateModalOpen.set(true);
  }

  closeCertificateModal(): void {
    this.certificateModalOpen.set(false);
    this.selectedCertificate.set(null);
  }

  showSampleApplication(): void {
    this.applicationToken.set('GP-2026-104');
    this.applicationResult.set({
      label: this.language.translate('documentVerificationInProgress'),
      detail: this.language.translate('sampleApplicationStatus'),
      color: 'warning',
    });
  }

  checkApplicationStatus(): void {
    const token = this.applicationToken().trim().toUpperCase();
    if (!token) {
      this.applicationResult.set({
        label: this.language.translate('tokenRequired'),
        detail: this.language.translate('tokenRequiredDescription'),
        color: 'medium',
      });
      return;
    }

    this.applicationResult.set(
      token === 'GP-2026-104'
        ? {
            label: this.language.translate('documentVerificationInProgress'),
            detail: this.language.translate('sampleApplicationStatus'),
            color: 'warning' as const,
          }
        : {
            label: this.language.translate('informationUnavailable'),
            detail: this.language.translate('sampleTokenNotFound'),
            color: 'medium',
          },
    );
  }

  checkPropertyTax(): void {
    const id = this.propertyId().trim().toUpperCase();
    if (!id) {
      this.presentToast(this.language.translate('enterPropertyNumber'));
      return;
    }

    const lookup = TAX_LOOKUP[id];
    this.propertyTaxResult.set({
      propertyId: id,
      houseTax: lookup?.houseTax ?? '—',
      waterTax: lookup?.waterTax ?? '—',
      note: lookup ? this.language.translate('sampleTaxNote') : this.language.translate('realTaxUnavailable'),
    });
  }

  contactUnavailable(profile: CitizenProfile): void {
    if (!this.hasPhoneNumber(profile)) this.presentToast(this.language.translate('noContactNumber', { phone: '—' }));
  }

  handleProfileImageError(event: Event): void {
    const image = event.target;
    if (image instanceof HTMLImageElement && image.dataset['fallbackApplied'] !== 'true') {
      image.dataset['fallbackApplied'] = 'true';
      image.src = PLACEHOLDER_AVATAR;
    }
  }

  presentToast(message: string): void {
    this.toastMessage.set(message);
    this.toastOpen.set(true);
  }

  dismissToast(): void {
    this.toastOpen.set(false);
  }
}
