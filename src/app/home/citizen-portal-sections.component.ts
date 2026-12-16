import { Component, Input, signal } from '@angular/core';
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
  documentTextOutline,
  downloadOutline,
  heartOutline,
  openOutline,
  personOutline,
  ribbonOutline,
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

const APPLICATION_STATUS_LOOKUP: Record<string, ApplicationStatusResult> = {
  'GP-2026-104': {
    label: 'कागदपत्रांची पडताळणी सुरू',
    detail: 'हा नमुना अर्ज आहे. वास्तविक अर्जाची स्थिती जोडलेली नाही.',
    color: 'warning',
  },
};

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
      documentTextOutline,
      downloadOutline,
      heartOutline,
      openOutline,
      personOutline,
      ribbonOutline,
      searchOutline,
      shieldCheckmarkOutline,
    });
  }

  get visibleCertificateServices(): CertificateService[] {
    const services = this.content?.certificateServices ?? [];
    return this.showAllCertificates() ? services : services.slice(0, 8);
  }

  get localLeadershipProfiles(): CitizenProfile[] {
    return [...(this.content?.panchayatOfficials ?? []), ...(this.content?.staff ?? [])];
  }

  leadershipLocation(): string {
    return [
      this.tenantName.trim() || 'ग्रामपंचायत',
      this.taluka.trim() ? `ता. ${this.taluka.trim()}` : '',
      this.district.trim() ? `जि. ${this.district.trim()}` : '',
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
    this.applicationResult.set(APPLICATION_STATUS_LOOKUP['GP-2026-104']);
  }

  checkApplicationStatus(): void {
    const token = this.applicationToken().trim().toUpperCase();
    if (!token) {
      this.applicationResult.set({
        label: 'टोकन क्रमांक टाका',
        detail: 'स्थिती तपासण्यासाठी अर्जाचा टोकन क्रमांक आवश्यक आहे.',
        color: 'medium',
      });
      return;
    }

    this.applicationResult.set(
      APPLICATION_STATUS_LOOKUP[token] ?? {
        label: 'माहिती उपलब्ध नाही',
        detail: 'हा टोकन क्रमांक नमुना नोंदीत सापडला नाही.',
        color: 'medium',
      },
    );
  }

  checkPropertyTax(): void {
    const id = this.propertyId().trim().toUpperCase();
    if (!id) {
      this.presentToast('मालमत्ता क्रमांक / घर नंबर टाका.');
      return;
    }

    const lookup = TAX_LOOKUP[id];
    this.propertyTaxResult.set({
      propertyId: id,
      houseTax: lookup?.houseTax ?? '—',
      waterTax: lookup?.waterTax ?? '—',
      note: lookup
        ? 'हा नमुना क्रमांक आहे; वास्तविक थकबाकीची माहिती जोडलेली नाही.'
        : 'या मालमत्तेची वास्तविक थकबाकीची माहिती अद्याप उपलब्ध नाही.',
    });
  }

  contactUnavailable(profile: CitizenProfile): void {
    if (!profile.phone.trim()) {
      this.presentToast('संपर्क क्रमांक उपलब्ध नाही (—)');
    }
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
