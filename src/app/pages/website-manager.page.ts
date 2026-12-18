import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import type { OnDestroy, OnInit, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon, IonToggle } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  businessOutline,
  checkmarkCircleOutline,
  eyeOutline,
  imageOutline,
  locationOutline,
  trashOutline,
} from 'ionicons/icons';
import { firstValueFrom } from 'rxjs';

import type { TranslationKey } from '../i18n/translations';
import type { GovernmentBuilding, GovernmentBuildingsConfig, GovernmentVillage } from '../models/government-buildings';
import type { LocalBusinessRecord } from '../models/local-business';
import type {
  CitizenServiceItem,
  GpOfficeBearer,
  GpStaffMember,
  OverviewCard,
  PublicWebsiteConfig,
  TenantSiteConfig,
  WebsiteBannerItem,
  WebsiteConfig,
  WebsiteFooterConfig,
  WebsiteFooterLink,
  WebsiteSection,
  WebsiteSectionField,
  WebsiteSectionKey,
  WebsitePersonItem,
} from '../models/tenant-site-config';
import { createDefaultWebsiteFooterConfig } from '../models/website-config.model';
import { AuthService } from '../services/auth.service';
import { GpBuildingsService } from '../services/gp-buildings.service';
import { LocalBusinessesService } from '../services/local-businesses.service';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';
import { TenantMediaService } from '../services/tenant-media.service';
import { WebsiteConfigService } from '../services/website-config.service';
import { LanguageService } from '../services/language.service';

const MAX_BANNER_SIZE = 5 * 1024 * 1024;
const DEFAULT_FOOTER_QUICK_LINKS: Record<string, { label: string; key: TranslationKey }> = {
  home: { label: 'मुख्य पृष्ठ व डॅशबोर्ड', key: 'footerLinkHome' },
  about: { label: 'ग्रामपंचायत विषयी व इतिहास', key: 'footerLinkAbout' },
  services: { label: 'आपले सरकार सेवा केंद्र', key: 'footerLinkServices' },
  development: { label: 'विकास कामे व चालू योजना', key: 'footerLinkDevelopment' },
  tax: { label: 'मालमत्ता कर व नमुना ८ शोध', key: 'footerLinkTax' },
  notices: { label: 'जाहीर सूचना व ठराव', key: 'footerLinkNotices' },
  charter: { label: 'नागरिक सनद (Citizen Charter)', key: 'footerLinkCharter' },
};
const DEFAULT_FOOTER_SCHEME_LINKS: Record<string, { label: string; key: TranslationKey }> = {
  'pmay-g': { label: 'प्रधानमंत्री आवास योजना (PMAY-G)', key: 'footerSchemeHousing' },
  'jal-jeevan': { label: 'जलजीवन मिशन — हर घर नल', key: 'footerSchemeWater' },
  'finance-commission': { label: '१५ वा वित्त आयोग विकास निधी', key: 'footerSchemeFinance' },
  'swachh-bharat': { label: 'स्वच्छ भारत मिशन (ग्रामीण)', key: 'footerSchemeClean' },
  mgnregs: { label: 'रोजगार हमी योजना (MGNREGS)', key: 'footerSchemeEmployment' },
  registrations: { label: 'जन्म, मृत्यू व विवाह नोंदणी', key: 'footerSchemeRegistration' },
  rti: { label: 'माहितीचा अधिकार (RTI 2005)', key: 'footerSchemeRti' },
};

type WebsiteSetupStep = 'branding' | 'sections' | 'officials' | 'contact';

@Component({
  selector: 'app-website-manager-page',
  standalone: true,
  templateUrl: './website-manager.page.html',
  styleUrl: './website-manager.page.scss',
  imports: [FormsModule, IonButton, IonContent, IonIcon, IonToggle],
})
export class WebsiteManagerPage implements OnInit, OnDestroy {
  private readonly websiteConfigService = inject(WebsiteConfigService);
  private readonly tenantContent = inject(TenantContentService);
  private readonly tenantMedia = inject(TenantMediaService);
  private readonly gpBuildingsService = inject(GpBuildingsService);
  private readonly localBusinessesService = inject(LocalBusinessesService);
  private readonly auth = inject(AuthService);
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  readonly language = inject(LanguageService);

  readonly tenants = signal<TenantSummary[]>([]);
  readonly websiteSteps: { id: WebsiteSetupStep; label: TranslationKey }[] = [
    { id: 'branding', label: 'branding' },
    { id: 'sections', label: 'publicSections' },
    { id: 'officials', label: 'officialsStep' },
    { id: 'contact', label: 'contactOffice' },
  ];
  readonly activeWebsiteStep = signal<WebsiteSetupStep>('branding');
  readonly selectedSlug = signal('');
  readonly config = signal<TenantSiteConfig | null>(null);
  readonly banners = signal<WebsiteBannerItem[]>([]);
  readonly sections = signal<WebsiteSection[]>([]);
  readonly savedBanners = signal<WebsiteBannerItem[]>([]);
  readonly savedSections = signal<WebsiteSection[]>([]);
  readonly overviewCards = signal<OverviewCard[]>([]);
  readonly citizenServices = signal<CitizenServiceItem[]>([]);
  readonly adminOfficers = signal<WebsitePersonItem[]>([]);
  readonly gpOfficeBearers = signal<GpOfficeBearer[]>([]);
  readonly gpStaff = signal<GpStaffMember[]>([]);
  readonly footer = signal<WebsiteFooterConfig>(createDefaultWebsiteFooterConfig());
  readonly buildingsConfig = signal<GovernmentBuildingsConfig | null>(null);
  readonly buildingsLoading = signal(false);
  readonly buildingsLoadMessage = signal('');
  readonly localBusinesses = signal<LocalBusinessRecord[]>([]);
  readonly localBusinessesLoading = signal(false);
  readonly localBusinessesMessage = signal('');
  readonly savingBusinessId = signal('');
  readonly fixedStatsVisible = signal(false);
  readonly savedWebsiteConfig = signal<WebsiteConfig | null>(null);
  readonly editingItemIds = signal<string[]>([]);
  readonly orderedBanners = computed(() => [...this.banners()].sort((left, right) => left.order - right.order));
  readonly previewUrl = computed(() => {
    const slug = this.selectedSlug();
    const tenant = this.tenants().find((item) => item.slug === slug);
    const domain = tenant?.domain?.trim().toLowerCase();
    const subdomain = !domain || domain === 'smartgpo.in' || domain === slug ? `${slug}.smartgpo.in` : domain;
    return slug ? `https://${subdomain}` : '';
  });
  readonly isSaving = signal(false);
  readonly uploadingBannerId = signal('');
  readonly uploadingPersonId = signal('');
  readonly uploadingBuildingId = signal('');
  readonly isImageUploadInProgress = computed(
    () => !!this.uploadingBannerId() || !!this.uploadingPersonId() || !!this.uploadingBuildingId(),
  );
  get businessCategories(): string[] {
    return [
      this.language.translate('businessCategoryAgriculture'),
      this.language.translate('businessCategoryHealth'),
      this.language.translate('businessCategoryConstruction'),
      this.language.translate('businessCategoryEducation'),
      this.language.translate('businessCategoryMachinery'),
    ];
  }
  readonly statusMessage = signal('');

  get websiteStepIndex(): number {
    return this.websiteSteps.findIndex((step) => step.id === this.activeWebsiteStep());
  }

  selectWebsiteStep(step: WebsiteSetupStep): void {
    this.activeWebsiteStep.set(step);
  }

  previousWebsiteStep(): void {
    const previousStep = this.websiteSteps[this.websiteStepIndex - 1];
    if (previousStep) this.activeWebsiteStep.set(previousStep.id);
  }

  nextWebsiteStep(): void {
    const nextStep = this.websiteSteps[this.websiteStepIndex + 1];
    if (nextStep) this.activeWebsiteStep.set(nextStep.id);
  }

  constructor() {
    addIcons({ businessOutline, checkmarkCircleOutline, eyeOutline, imageOutline, locationOutline, trashOutline });
  }

  ngOnInit(): void {
    this.tenantContent.listTenants().subscribe({
      next: (tenants) => {
        const assignedSlugs = new Set(this.auth.assignedTenants().map((tenant) => tenant.slug));
        const availableTenants = this.auth.isSuperAdmin()
          ? tenants
          : tenants.filter((tenant) => assignedSlugs.has(tenant.slug));
        this.tenants.set(availableTenants);
        const firstSlug = availableTenants[0]?.slug;
        if (firstSlug) {
          this.loadTenant(firstSlug);
        } else {
          this.statusMessage.set(
            this.language.translate(this.auth.isSuperAdmin() ? 'noPanchayats' : 'savedSiteUnavailable'),
          );
        }
      },
      error: () => this.statusMessage.set(this.language.translate('loadSitesFailed')),
    });
  }

  ngOnDestroy(): void {
    this.localBusinesses().forEach((business) => this.releaseLocalBusinessPhotoPreview(business));
  }

  loadTenant(slug: string): void {
    this.activeWebsiteStep.set('branding');
    this.selectedSlug.set(slug);
    const selectedTenant = this.tenants().find((tenant) => tenant.slug === slug);
    this.footer.set(
      createDefaultWebsiteFooterConfig(
        selectedTenant
          ? {
              slug: selectedTenant.slug,
              name: selectedTenant.name,
              villageName: selectedTenant.villageName,
            }
          : { slug },
      ),
    );
    this.statusMessage.set('');
    this.config.set(null);
    this.banners.set([]);
    this.sections.set([]);
    this.overviewCards.set([]);
    this.citizenServices.set([]);
    this.adminOfficers.set([]);
    this.gpOfficeBearers.set([]);
    this.gpStaff.set([]);
    this.buildingsConfig.set(null);
    this.localBusinesses().forEach((business) => this.releaseLocalBusinessPhotoPreview(business));
    this.localBusinesses.set([]);
    this.localBusinessesMessage.set('');
    this.loadBuildingsConfig(slug);
    this.loadLocalBusinesses(slug);
    this.websiteConfigService.getWebsiteConfig(slug).subscribe({
      next: (website) => {
        if (this.selectedSlug() !== slug) return;
        if (!website) {
          this.statusMessage.set(this.language.translate('siteLoadUnavailable'));
          return;
        }

        this.applyWebsiteConfig(website);
      },
      error: (error: unknown) => {
        if (this.selectedSlug() !== slug) return;
        this.statusMessage.set(error instanceof Error ? error.message : this.language.translate('siteLoadFailed'));
      },
    });
  }

  addBanner(): void {
    try {
      const cryptoApi = this.browserWindow?.crypto;
      if (!cryptoApi?.randomUUID) {
        throw new Error('नवीन बॅनरसाठी सुरक्षित ID तयार करता येत नाही.');
      }

      const id = cryptoApi.randomUUID();
      this.banners.update((banners) => [...banners, { id, imageUrl: '', caption: '', order: banners.length + 1 }]);
      this.beginEditing(id);
      this.statusMessage.set(this.language.translate('addSaveChanges'));
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : this.language.translate('secureIdFailed'));
    }
  }

  async uploadPersonPhoto(
    event: Event,
    collection: 'adminOfficers' | 'gpOfficeBearers' | 'gpStaff',
    id: string,
  ): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const person = this.currentCollection(collection).find((item) => item.id === id);
    const tenant = this.config();
    if (!person || !tenant) {
      this.statusMessage.set(this.language.translate('siteSelectionRequired'));
      return;
    }
    if (!file.type.startsWith('image/')) {
      this.statusMessage.set(this.language.translate('imageTypeError'));
      return;
    }
    if (file.size > MAX_BANNER_SIZE) {
      this.statusMessage.set(this.language.translate('imageSizeError'));
      return;
    }

    const previousPhoto = 'photoUrl' in person && typeof person.photoUrl === 'string' ? person.photoUrl : '';
    this.uploadingPersonId.set(id);
    try {
      const previewUrl = await this.readFile(file);
      this.updatePerson(collection, id, { photoUrl: previewUrl });
      const uploaded = await this.tenantMedia.uploadImage(tenant.slug, 'officials', file);
      this.updatePerson(collection, id, { photoUrl: uploaded.publicUrl });
      this.statusMessage.set(this.language.translate('uploadSucceededSave'));
    } catch (error) {
      this.updatePerson(collection, id, { photoUrl: previousPhoto });
      this.statusMessage.set(error instanceof Error ? error.message : this.language.translate('uploadFailed'));
    } finally {
      this.uploadingPersonId.set('');
    }
  }

  updateBanner(id: string, patch: Partial<WebsiteBannerItem>): void {
    this.banners.update((banners) => banners.map((banner) => (banner.id === id ? { ...banner, ...patch } : banner)));
  }

  updateBannerOrder(id: string, value: string | number | null): void {
    const order = Math.trunc(Number(value));
    if (Number.isFinite(order) && order > 0) {
      this.updateBanner(id, { order });
    }
  }

  removeBanner(id: string): void {
    this.banners.update((banners) => banners.filter((banner) => banner.id !== id));
    this.finishEditing(id);
    this.statusMessage.set(this.language.translate('removeSaveChanges'));
  }

  addOverviewCard(): void {
    this.createItem(
      (id) => ({ id, label: '', value: '', icon: 'stats-chart-outline', visible: true }),
      this.overviewCards,
    );
  }

  updateOverviewCard(id: string, patch: Partial<OverviewCard>): void {
    this.updateItem(this.overviewCards, id, patch);
  }

  removeOverviewCard(id: string): void {
    this.removeItem(this.overviewCards, id);
  }

  addCitizenService(): void {
    this.createItem(
      (id) => ({ id, title: '', description: '', icon: 'document-text-outline', visible: true }),
      this.citizenServices,
    );
  }

  updateCitizenService(id: string, patch: Partial<CitizenServiceItem>): void {
    this.updateItem(this.citizenServices, id, patch);
  }

  removeCitizenService(id: string): void {
    this.removeItem(this.citizenServices, id);
  }

  updateFooter(patch: Partial<WebsiteFooterConfig>): void {
    this.footer.update((footer) => ({ ...footer, ...patch }));
  }

  footerFieldDisplay(
    field:
      'newsletterTitle' | 'officeHours' | 'officeAddress' | 'officerDesignation' | 'taglineBadge' | 'poweredByText',
    value: string,
  ): string {
    const defaults: Partial<Record<typeof field, { value: string; key: TranslationKey }>> = {
      newsletterTitle: { value: 'महत्त्वाच्या सूचना व अपडेट्स मिळवा', key: 'newsletterTitle' },
      officeHours: {
        value: 'सोमवार ते शनिवार: सकाळी १०:०० ते सायंकाळी ५:४५',
        key: 'defaultOfficeHours',
      },
      officerDesignation: { value: 'ग्रामपंचायत अधिकारी', key: 'gramPanchayatOfficer' },
      taglineBadge: { value: 'डिजिटल ग्रामपंचायत उपक्रम | ISO 9001:2015', key: 'defaultTaglineBadge' },
      poweredByText: {
        value: 'विकसित व तांत्रिक सहाय्य: स्मार्ट जीपी (SmartGPO)',
        key: 'defaultPoweredBy',
      },
    };
    const defaultValue = defaults[field];
    if (defaultValue && value === defaultValue.value) {
      return this.language.translate(defaultValue.key);
    }

    if (field === 'officeAddress' && this.isDefaultFooterAddress(value)) {
      const tenant = this.config();
      if (!tenant) return value;
      return [
        this.language.translate('panchayatOffice'),
        this.language.localize(tenant.name) || this.language.localize(tenant.villageName),
        this.language.localize(tenant.panchayatSamiti),
        this.language.localize(tenant.district),
        this.language.localize(tenant.state),
      ]
        .filter(Boolean)
        .join(', ');
    }

    return value;
  }

  footerLinkLabel(collection: 'quickLinks' | 'schemeLinks', link: WebsiteFooterLink): string {
    const defaults = collection === 'quickLinks' ? DEFAULT_FOOTER_QUICK_LINKS : DEFAULT_FOOTER_SCHEME_LINKS;
    const defaultLink = defaults[link.id];
    return defaultLink?.label === link.label ? this.language.translate(defaultLink.key) : link.label;
  }

  updateFooterSocial(key: keyof WebsiteFooterConfig['socialLinks'], value: string): void {
    this.footer.update((footer) => ({
      ...footer,
      socialLinks: { ...footer.socialLinks, [key]: value },
    }));
  }

  addFooterLink(collection: 'quickLinks' | 'schemeLinks'): void {
    const id = this.createRecordId();
    if (!id) return;
    this.footer.update((footer) => ({
      ...footer,
      [collection]: [...footer[collection], { id, label: '', url: '', visible: true }],
    }));
    this.statusMessage.set(this.language.translate('addSaveChanges'));
  }

  updateFooterLink(collection: 'quickLinks' | 'schemeLinks', id: string, patch: Partial<WebsiteFooterLink>): void {
    this.footer.update((footer) => ({
      ...footer,
      [collection]: footer[collection].map((link) => (link.id === id ? { ...link, ...patch } : link)),
    }));
  }

  moveFooterLink(collection: 'quickLinks' | 'schemeLinks', index: number, direction: -1 | 1): void {
    this.footer.update((footer) => {
      const links = [...footer[collection]];
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= links.length) return footer;
      [links[index], links[nextIndex]] = [links[nextIndex], links[index]];
      return { ...footer, [collection]: links };
    });
  }

  removeFooterLink(collection: 'quickLinks' | 'schemeLinks', id: string): void {
    this.footer.update((footer) => ({
      ...footer,
      [collection]: footer[collection].filter((link) => link.id !== id),
    }));
    this.statusMessage.set(this.language.translate('removeSaveChanges'));
  }

  addAdminOfficer(): void {
    this.createItem((id) => ({ id, photoUrl: '', name: '', designation: '', visible: true }), this.adminOfficers);
  }

  addGpOfficeBearer(): void {
    this.createItem(
      (id) => ({ id, photoUrl: '', name: '', designation: '', mobile: '', visible: true }),
      this.gpOfficeBearers,
    );
  }

  addGpStaff(): void {
    this.createItem((id) => ({ id, photoUrl: '', name: '', designation: '', mobile: '', visible: true }), this.gpStaff);
  }

  updatePerson(
    collection: 'adminOfficers' | 'gpOfficeBearers' | 'gpStaff',
    id: string,
    patch: Partial<WebsitePersonItem & { mobile: string }>,
  ): void {
    if (collection === 'adminOfficers') {
      this.updateItem(this.adminOfficers, id, patch);
    } else if (collection === 'gpOfficeBearers') {
      this.updateItem(this.gpOfficeBearers, id, patch);
    } else {
      this.updateItem(this.gpStaff, id, patch);
    }
  }

  removePerson(collection: 'adminOfficers' | 'gpOfficeBearers' | 'gpStaff', id: string): void {
    if (collection === 'adminOfficers') {
      this.removeItem(this.adminOfficers, id);
    } else if (collection === 'gpOfficeBearers') {
      this.removeItem(this.gpOfficeBearers, id);
    } else {
      this.removeItem(this.gpStaff, id);
    }
  }

  updateBuildingsHeader(patch: Partial<Pick<GovernmentBuildingsConfig, 'visible' | 'title' | 'subtitle'>>): void {
    this.buildingsConfig.update((config) => (config ? { ...config, ...patch } : config));
  }

  addGovernmentVillage(): void {
    const id = this.createRecordId();
    if (!id) return;
    this.buildingsConfig.update((config) =>
      config
        ? {
            ...config,
            villages: [...config.villages, { id, villageName: '', settlementLabel: '', visible: true, buildings: [] }],
          }
        : config,
    );
    this.statusMessage.set(this.language.translate('addSaveChanges'));
  }

  updateGovernmentVillage(id: string, patch: Partial<GovernmentVillage>): void {
    this.buildingsConfig.update((config) =>
      config
        ? {
            ...config,
            villages: config.villages.map((village) => (village.id === id ? { ...village, ...patch } : village)),
          }
        : config,
    );
  }

  removeGovernmentVillage(id: string): void {
    this.buildingsConfig.update((config) =>
      config ? { ...config, villages: config.villages.filter((village) => village.id !== id) } : config,
    );
    this.statusMessage.set(this.language.translate('removeSaveChanges'));
  }

  addGovernmentBuilding(villageId: string): void {
    const id = this.createRecordId();
    if (!id) return;
    const building: GovernmentBuilding = {
      id,
      categoryBadge: '',
      buildingName: '',
      settlement: '',
      photoUrl: '',
      visible: true,
    };
    this.buildingsConfig.update((config) =>
      config
        ? {
            ...config,
            villages: config.villages.map((village) =>
              village.id === villageId ? { ...village, buildings: [...village.buildings, building] } : village,
            ),
          }
        : config,
    );
    this.statusMessage.set(this.language.translate('addSaveChanges'));
  }

  updateGovernmentBuilding(villageId: string, buildingId: string, patch: Partial<GovernmentBuilding>): void {
    this.buildingsConfig.update((config) =>
      config
        ? {
            ...config,
            villages: config.villages.map((village) =>
              village.id === villageId
                ? {
                    ...village,
                    buildings: village.buildings.map((building) =>
                      building.id === buildingId ? { ...building, ...patch } : building,
                    ),
                  }
                : village,
            ),
          }
        : config,
    );
  }

  removeGovernmentBuilding(villageId: string, buildingId: string): void {
    this.buildingsConfig.update((config) =>
      config
        ? {
            ...config,
            villages: config.villages.map((village) =>
              village.id === villageId
                ? { ...village, buildings: village.buildings.filter((building) => building.id !== buildingId) }
                : village,
            ),
          }
        : config,
    );
    this.statusMessage.set(this.language.translate('removeSaveChanges'));
  }

  async uploadGovernmentBuildingPhoto(event: Event, villageId: string, buildingId: string): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const tenant = this.tenants().find((item) => item.slug === this.selectedSlug());
    const building = this.buildingsConfig()
      ?.villages.find((village) => village.id === villageId)
      ?.buildings.find((item) => item.id === buildingId);
    if (!tenant || !building) {
      this.statusMessage.set(this.language.translate('siteSelectionRequired'));
      return;
    }

    this.uploadingBuildingId.set(buildingId);
    try {
      const uploaded = await this.gpBuildingsService.uploadBuildingPhoto(tenant.slug, file);
      this.updateGovernmentBuilding(villageId, buildingId, { photoUrl: uploaded.publicUrl });
      this.statusMessage.set(this.language.translate('uploadSucceededSave'));
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : this.language.translate('uploadFailed'));
    } finally {
      this.uploadingBuildingId.set('');
    }
  }

  addLocalBusiness(): void {
    const tenant = this.tenants().find((item) => item.slug === this.selectedSlug());
    const id = this.createRecordId();
    if (!tenant?.id || !id) return;
    const tenantId = tenant.id;

    this.localBusinesses.update((businesses) => [
      ...businesses,
      {
        id,
        gram_panchayat_id: tenantId,
        subdomain: this.previewUrl().replace(/^https:\/\//, ''),
        category: this.businessCategories[0],
        business_name: '',
        subtitle: '',
        contact_number: '',
        address_or_ward: '',
        photo_url: '',
        valid_until: null,
        visible: true,
        sort_order: businesses.length,
        updated_at: new Date().toISOString(),
        selectedPhoto: null,
      },
    ]);
    this.localBusinessesMessage.set(this.language.translate('addSaveChanges'));
  }

  updateLocalBusiness(id: string, patch: Partial<LocalBusinessRecord>): void {
    this.localBusinesses.update((businesses) =>
      businesses.map((business) => (business.id === id ? { ...business, ...patch } : business)),
    );
  }

  selectLocalBusinessPhoto(event: Event, id: string): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const business = this.localBusinesses().find((item) => item.id === id);
    if (!business) return;

    this.releaseLocalBusinessPhotoPreview(business);
    const urlApi = this.browserWindow?.URL;
    const photoPreviewUrl = typeof urlApi?.createObjectURL === 'function' ? urlApi.createObjectURL(file) : undefined;
    this.updateLocalBusiness(id, { selectedPhoto: file, photoPreviewUrl });
    this.localBusinessesMessage.set(this.language.translate('businessPhotoInstructions'));
  }

  async saveLocalBusiness(business: LocalBusinessRecord): Promise<void> {
    if (this.isSaving()) return;

    const tenant = this.tenants().find((item) => item.slug === this.selectedSlug());
    if (!tenant?.id || tenant.id !== business.gram_panchayat_id) {
      this.localBusinessesMessage.set(this.language.translate('siteSelectionRequired'));
      return;
    }

    const sortOrder = this.localBusinesses().findIndex((item) => item.id === business.id);
    this.savingBusinessId.set(business.id);
    this.localBusinessesMessage.set('');
    try {
      const saved = await this.localBusinessesService.saveBusiness({
        ...business,
        sort_order: Math.max(sortOrder, 0),
      });
      this.releaseLocalBusinessPhotoPreview(business);
      this.localBusinesses.update((businesses) => businesses.map((item) => (item.id === saved.id ? saved : item)));
      this.localBusinessesMessage.set(this.language.translate('businessSaved'));
    } catch (error) {
      this.localBusinessesMessage.set(
        error instanceof Error ? error.message : this.language.translate('businessSaveFailed'),
      );
    } finally {
      this.savingBusinessId.set('');
    }
  }

  async removeLocalBusiness(id: string): Promise<void> {
    this.localBusinessesMessage.set('');
    try {
      await this.localBusinessesService.deleteBusiness(id);
      const business = this.localBusinesses().find((item) => item.id === id);
      if (business) this.releaseLocalBusinessPhotoPreview(business);
      this.localBusinesses.update((businesses) => businesses.filter((business) => business.id !== id));
      this.localBusinessesMessage.set(this.language.translate('businessDeleted'));
    } catch (error) {
      this.localBusinessesMessage.set(
        error instanceof Error ? error.message : this.language.translate('businessDeleteFailed'),
      );
    }
  }

  setFixedStatsVisibility(visible: boolean): void {
    this.fixedStatsVisible.set(visible);
    this.sections.update((sections) =>
      sections.map((section) => (section.key === 'onlineTax' ? { ...section, visible } : section)),
    );
  }

  beginEditing(id: string): void {
    this.editingItemIds.update((ids) => (ids.includes(id) ? ids : [...ids, id]));
  }

  finishEditing(id: string): void {
    this.editingItemIds.update((ids) => ids.filter((itemId) => itemId !== id));
  }

  isEditing(id: string): boolean {
    return this.editingItemIds().includes(id);
  }

  isItemEdited(
    item: { id: string },
    collection: 'banners' | 'overviewCards' | 'citizenServices' | 'adminOfficers' | 'gpOfficeBearers' | 'gpStaff',
  ): boolean {
    const savedConfig = this.savedWebsiteConfig();
    const saved = savedConfig?.[collection] ?? [];
    return (
      JSON.stringify(this.currentCollection(collection).find((candidate) => candidate.id === item.id)) !==
      JSON.stringify(saved.find((candidate) => candidate.id === item.id))
    );
  }

  async uploadBanner(event: Event, id: string): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const currentBanner = this.banners().find((banner) => banner.id === id);
    const tenant = this.config();
    if (!currentBanner || !tenant) {
      this.statusMessage.set(this.language.translate('siteSelectionRequired'));
      return;
    }
    if (!file.type.startsWith('image/')) {
      this.statusMessage.set(this.language.translate('imageTypeError'));
      return;
    }
    if (file.size > MAX_BANNER_SIZE) {
      this.statusMessage.set(this.language.translate('imageSizeError'));
      return;
    }

    this.uploadingBannerId.set(id);
    this.statusMessage.set(this.language.translate('uploading'));
    try {
      const previewUrl = await this.readFile(file);
      this.updateBanner(id, { imageUrl: previewUrl });
      const uploaded = await this.tenantMedia.uploadImage(tenant.slug, 'banner', file);
      this.updateBanner(id, { imageUrl: uploaded.publicUrl, storagePath: uploaded.storagePath });
      this.statusMessage.set(this.language.translate('uploadSucceededSave'));
    } catch (error) {
      this.updateBanner(id, { imageUrl: currentBanner.imageUrl, storagePath: currentBanner.storagePath });
      this.statusMessage.set(error instanceof Error ? error.message : this.language.translate('uploadFailed'));
    } finally {
      this.uploadingBannerId.set('');
    }
  }

  setSectionVisibility(key: WebsiteSectionKey, visible: boolean): void {
    if (key === 'onlineTax') {
      this.fixedStatsVisible.set(visible);
    }
    this.sections.update((sections) =>
      sections.map((section) => (section.key === key ? { ...section, visible } : section)),
    );
    this.config.update((config) => {
      if (!config) return config;
      if (key === 'overview') {
        return { ...config, statistics: { ...config.statistics, enabled: visible } };
      }
      if (key === 'citizenServices') {
        return {
          ...config,
          sections: config.sections.map((section) =>
            section.type === 'services' ? { ...section, enabled: visible } : section,
          ),
        };
      }
      return config;
    });
  }

  updateSectionTitle(key: WebsiteSectionKey, title: string): void {
    this.sections.update((sections) =>
      sections.map((section) => (section.key === key ? { ...section, title } : section)),
    );
    this.config.update((config) => {
      if (!config) return config;
      if (key === 'overview') {
        return {
          ...config,
          statistics: { ...config.statistics, title: { ...config.statistics.title, mr: title } },
        };
      }
      return config;
    });
  }

  updateSectionField(key: WebsiteSectionKey, fieldId: string, value: string): void {
    this.sections.update((sections) =>
      sections.map((section) =>
        section.key === key
          ? {
              ...section,
              fields: section.fields.map((field) => (field.id === fieldId ? { ...field, value } : field)),
            }
          : section,
      ),
    );

    this.config.update((config) => {
      if (!config) return config;
      if (key === 'overview') {
        return {
          ...config,
          statistics: {
            ...config.statistics,
            cards: config.statistics.cards.map((card) => (card.id === fieldId ? { ...card, value } : card)),
          },
        };
      }
      if (key === 'announcements' && fieldId === 'notice-text') {
        return {
          ...config,
          announcement: { ...config.announcement, title: { ...config.announcement.title, mr: value } },
        };
      }
      return config;
    });
  }

  isSectionEdited(section: WebsiteSection): boolean {
    return JSON.stringify(section) !== JSON.stringify(this.savedSections().find((item) => item.key === section.key));
  }

  isTitleEdited(section: WebsiteSection): boolean {
    return section.title !== this.savedSections().find((item) => item.key === section.key)?.title;
  }

  isFieldEdited(section: WebsiteSection, field: WebsiteSectionField): boolean {
    return (
      field.value !==
      this.savedSections()
        .find((item) => item.key === section.key)
        ?.fields.find((item) => item.id === field.id)?.value
    );
  }

  isBannerEdited(banner: WebsiteBannerItem): boolean {
    return JSON.stringify(banner) !== JSON.stringify(this.savedBanners().find((item) => item.id === banner.id));
  }

  displayValue(field: WebsiteSectionField): string {
    const value = field.value.trim();
    if (!value) return '—';
    return field.type === 'percentage' ? `${value}%` : value;
  }

  async save(): Promise<void> {
    if (this.isSaving()) return;

    const tenant = this.config();
    const currentBuildings = this.buildingsConfig();
    if (!tenant?.id) {
      this.statusMessage.set(this.language.translate('siteSelectionRequired'));
      return;
    }
    if (this.buildingsLoading() || !currentBuildings) {
      this.statusMessage.set(this.language.translate('waitForLoad'));
      return;
    }
    if (this.localBusinessesLoading()) {
      this.statusMessage.set(this.language.translate('waitForLoad'));
      return;
    }
    if (this.isImageUploadInProgress()) {
      this.statusMessage.set(this.language.translate('waitForLoad'));
      return;
    }

    const data: WebsiteConfig = {
      gram_panchayat_id: tenant.id,
      subdomain: this.previewUrl().replace(/^https:\/\//, ''),
      banners: this.orderedBanners().map((banner) => ({ ...banner })),
      overviewCards: this.overviewCards().map((card) => ({ ...card })),
      citizenServices: this.citizenServices().map((service) => ({ ...service })),
      fixedStats: { visible: this.fixedStatsVisible() },
      adminOfficers: this.adminOfficers().map((person) => ({ ...person })),
      gpOfficeBearers: this.gpOfficeBearers().map((person) => ({ ...person })),
      gpStaff: this.gpStaff().map((person) => ({ ...person })),
      footer: this.cloneFooter(this.footer()),
      sections: this.sections().map((section) => ({
        ...section,
        fields: section.fields.map((field) => ({ ...field })),
      })),
    };
    const buildingsData: GovernmentBuildingsConfig = {
      ...currentBuildings,
      gram_panchayat_id: tenant.id,
      subdomain: data.subdomain,
    };

    this.isSaving.set(true);
    this.statusMessage.set('');
    try {
      for (const business of this.localBusinesses()) {
        const savedBusiness = await this.localBusinessesService.saveBusiness({
          ...business,
          gram_panchayat_id: tenant.id,
          subdomain: data.subdomain,
        });
        this.releaseLocalBusinessPhotoPreview(business);
        this.localBusinesses.update((businesses) =>
          businesses.map((item) => (item.id === savedBusiness.id ? savedBusiness : item)),
        );
      }

      const buildings = await firstValueFrom(this.gpBuildingsService.saveBuildingsConfig(buildingsData));
      if (!buildings.published) {
        throw new Error(buildings.message || this.language.translate('buildingsSaveFailed'));
      }

      const website = await firstValueFrom(
        this.websiteConfigService.saveWebsiteConfig(
          tenant.id,
          data.subdomain,
          data,
          this.auth.user()?.id,
          this.auth.isSuperAdmin(),
        ),
      );
      if (!website.published) {
        throw new Error(website.message || this.language.translate('websiteSaveFailed'));
      }

      this.config.set({ ...tenant, banner: { ...tenant.banner, websiteManager: data } });
      this.buildingsConfig.set({ ...buildingsData, updated_at: new Date().toISOString() });
      this.savedBanners.set(data.banners.map((banner) => ({ ...banner })));
      this.savedSections.set(this.cloneSections(data.sections));
      this.savedWebsiteConfig.set(this.cloneWebsiteConfig(data));
      this.editingItemIds.set([]);
      const warnings = [website.message, buildings.message].filter((message): message is string => Boolean(message));
      this.statusMessage.set([this.language.translate('saveSuccess'), ...warnings].join(' '));
    } catch (error) {
      this.statusMessage.set(this.formatSaveError(error));
    } finally {
      this.isSaving.set(false);
    }
  }

  private applyWebsiteConfig(website: PublicWebsiteConfig): void {
    this.config.set(website.tenant);
    this.banners.set(website.banners.map((banner) => ({ ...banner })));
    this.sections.set(this.cloneSections(website.sections));
    this.savedBanners.set(website.banners.map((banner) => ({ ...banner })));
    this.savedSections.set(this.cloneSections(website.sections));
    this.overviewCards.set(website.overviewCards.map((card) => ({ ...card })));
    this.citizenServices.set(website.citizenServices.map((service) => ({ ...service })));
    this.adminOfficers.set(website.adminOfficers.map((person) => ({ ...person })));
    this.gpOfficeBearers.set(website.gpOfficeBearers.map((person) => ({ ...person })));
    this.gpStaff.set(website.gpStaff.map((person) => ({ ...person })));
    this.footer.set(this.cloneFooter(website.footer));
    this.fixedStatsVisible.set(website.fixedStats.visible);
    this.savedWebsiteConfig.set(this.cloneWebsiteConfig(website));
    this.editingItemIds.set([]);
  }

  private loadBuildingsConfig(slug: string): void {
    const tenant = this.tenants().find((item) => item.slug === slug);
    if (!tenant?.id) {
      this.buildingsLoading.set(false);
      this.buildingsLoadMessage.set(this.language.translate('panchayatIdentityMissing'));
      return;
    }

    const tenantId = tenant.id;
    const domain = tenant.domain?.trim().toLowerCase();
    const subdomain = !domain || domain === 'smartgpo.in' || domain === slug ? `${slug}.smartgpo.in` : domain;
    this.buildingsLoading.set(true);
    this.buildingsLoadMessage.set('');
    this.gpBuildingsService.getPublicBuildingsBySubdomain(subdomain).subscribe({
      next: (result) => {
        if (this.selectedSlug() !== slug) return;
        this.buildingsConfig.set(
          result.config ?? {
            gram_panchayat_id: tenantId,
            subdomain,
            visible: true,
            title: 'शासकीय इमारती',
            subtitle: '',
            villages: [],
          },
        );
        this.buildingsLoadMessage.set(result.message ?? '');
        this.buildingsLoading.set(false);
      },
      error: (error: unknown) => {
        if (this.selectedSlug() !== slug) return;
        this.buildingsConfig.set(null);
        this.buildingsLoadMessage.set(
          error instanceof Error ? error.message : this.language.translate('governmentBuildingsUnavailable'),
        );
        this.buildingsLoading.set(false);
      },
    });
  }

  private loadLocalBusinesses(slug: string): void {
    const tenant = this.tenants().find((item) => item.slug === slug);
    if (!tenant?.id) {
      this.localBusinessesLoading.set(false);
      this.localBusinessesMessage.set(this.language.translate('businessIdentityMissing'));
      return;
    }

    this.localBusinessesLoading.set(true);
    this.localBusinessesMessage.set('');
    this.localBusinessesService.getAdminBusinesses(tenant.id).then(
      (businesses) => {
        if (this.selectedSlug() !== slug) return;
        this.localBusinesses.set(businesses);
        this.localBusinessesLoading.set(false);
      },
      (error: unknown) => {
        if (this.selectedSlug() !== slug) return;
        this.localBusinesses.set([]);
        this.localBusinessesMessage.set(
          error instanceof Error ? error.message : this.language.translate('businessLoadFailed'),
        );
        this.localBusinessesLoading.set(false);
      },
    );
  }

  private releaseLocalBusinessPhotoPreview(business: LocalBusinessRecord): void {
    const urlApi = this.browserWindow?.URL;
    if (business.photoPreviewUrl?.startsWith('blob:') && typeof urlApi?.revokeObjectURL === 'function') {
      urlApi.revokeObjectURL(business.photoPreviewUrl);
    }
  }

  private createRecordId(): string | null {
    const cryptoApi = this.browserWindow?.crypto;
    if (!cryptoApi?.randomUUID) {
      this.statusMessage.set(this.language.translate('secureIdFailed'));
      return null;
    }
    return cryptoApi.randomUUID();
  }

  private cloneWebsiteConfig(config: WebsiteConfig): WebsiteConfig {
    return {
      ...config,
      banners: config.banners.map((banner) => ({ ...banner })),
      overviewCards: config.overviewCards.map((card) => ({ ...card })),
      citizenServices: config.citizenServices.map((service) => ({ ...service })),
      adminOfficers: config.adminOfficers.map((person) => ({ ...person })),
      gpOfficeBearers: config.gpOfficeBearers.map((person) => ({ ...person })),
      gpStaff: config.gpStaff.map((person) => ({ ...person })),
      footer: this.cloneFooter(config.footer),
      fixedStats: { ...config.fixedStats },
      sections: this.cloneSections(config.sections),
    };
  }

  private cloneFooter(footer: WebsiteFooterConfig): WebsiteFooterConfig {
    return {
      ...footer,
      socialLinks: { ...footer.socialLinks },
      quickLinks: footer.quickLinks.map((link) => ({ ...link })),
      schemeLinks: footer.schemeLinks.map((link) => ({ ...link })),
    };
  }

  private isDefaultFooterAddress(address: string): boolean {
    const tenant = this.config();
    if (!tenant) return false;
    const name = tenant.name.mr.trim() || tenant.villageName.mr.trim();
    const candidates = [
      ['ग्रामपंचायत कार्यालय', name],
      ['ग्रामपंचायत कार्यालय', name, tenant.panchayatSamiti.mr.trim(), tenant.district.mr.trim(), tenant.state.mr.trim()],
    ].map((parts) => parts.filter(Boolean).join(', '));
    return candidates.includes(address);
  }

  private createItem<T extends { id: string }>(factory: (id: string) => T, collection: WritableSignal<T[]>): void {
    const cryptoApi = this.browserWindow?.crypto;
    if (!cryptoApi?.randomUUID) {
      this.statusMessage.set(this.language.translate('secureIdFailed'));
      return;
    }

    const id = cryptoApi.randomUUID();
    collection.update((items) => [...items, factory(id)]);
    this.beginEditing(id);
    this.statusMessage.set(this.language.translate('addSaveChanges'));
  }

  private updateItem<T extends { id: string }>(collection: WritableSignal<T[]>, id: string, patch: Partial<T>): void {
    collection.update((items) => items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  private removeItem<T extends { id: string }>(collection: WritableSignal<T[]>, id: string): void {
    collection.update((items) => items.filter((item) => item.id !== id));
    this.finishEditing(id);
    this.statusMessage.set(this.language.translate('removeSaveChanges'));
  }

  private currentCollection(
    collection: 'banners' | 'overviewCards' | 'citizenServices' | 'adminOfficers' | 'gpOfficeBearers' | 'gpStaff',
  ): { id: string }[] {
    switch (collection) {
      case 'banners':
        return this.banners();
      case 'overviewCards':
        return this.overviewCards();
      case 'citizenServices':
        return this.citizenServices();
      case 'adminOfficers':
        return this.adminOfficers();
      case 'gpOfficeBearers':
        return this.gpOfficeBearers();
      case 'gpStaff':
        return this.gpStaff();
    }
  }

  private cloneSections(sections: WebsiteSection[]): WebsiteSection[] {
    return sections.map((section) => ({
      ...section,
      fields: section.fields.map((field) => ({ ...field })),
    }));
  }

  private readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error('फाईल वाचता आली नाही.'));
      reader.readAsDataURL(file);
    });
  }

  private formatSaveError(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'object' && error !== null && 'message' in error) {
      const supabaseError = error as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown };
      return [supabaseError.message, supabaseError.code, supabaseError.details, supabaseError.hint]
        .filter((part): part is string => typeof part === 'string' && part.length > 0)
        .join(' · ');
    }
    return `वेबसाइट माहिती जतन करता आली नाही: ${String(error)}`;
  }
}
