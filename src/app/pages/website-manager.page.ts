import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import type { OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon, IonToggle } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, eyeOutline, imageOutline, trashOutline } from 'ionicons/icons';

import { GpStoreService } from '../core/gp-store.service';
import type { TenantSiteConfig } from '../models/tenant-site-config';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';

type PublicSectionKey = 'overview' | 'citizenServices' | 'onlineTax' | 'officials' | 'announcements';

interface PublicSectionSetting {
  key: PublicSectionKey;
  label: string;
  enabled: boolean;
}

const SECTION_LABELS: Pick<PublicSectionSetting, 'key' | 'label'>[] = [
  { key: 'overview', label: 'ग्रामपंचायत एका नजरेत' },
  { key: 'citizenServices', label: 'नागरिक सेवा व दाखले' },
  { key: 'onlineTax', label: 'ऑनलाइन कर भरणा' },
  { key: 'officials', label: 'पदाधिकारी व कर्मचारी' },
  { key: 'announcements', label: 'महत्त्वाच्या सूचना' },
];

@Component({
  selector: 'app-website-manager-page',
  standalone: true,
  templateUrl: './website-manager.page.html',
  styleUrl: './website-manager.page.scss',
  imports: [FormsModule, IonButton, IonContent, IonIcon, IonToggle],
})
export class WebsiteManagerPage implements OnInit {
  private readonly tenantContent = inject(TenantContentService);
  private readonly store = inject(GpStoreService);
  private readonly document = inject(DOCUMENT);
  private readonly browserWindow = this.document.defaultView;

  readonly tenants = signal<TenantSummary[]>([]);
  readonly selectedSlug = signal('');
  readonly config = signal<TenantSiteConfig | null>(null);
  readonly sections = signal<PublicSectionSetting[]>([]);
  readonly previewUrl = computed(() => (this.selectedSlug() ? `https://${this.selectedSlug()}.smartgpo.in` : ''));
  readonly isSaving = signal(false);
  readonly statusMessage = signal('');

  constructor() {
    addIcons({ checkmarkCircleOutline, eyeOutline, imageOutline, trashOutline });
  }

  ngOnInit(): void {
    this.tenantContent.listTenants().subscribe({
      next: (tenants) => {
        this.tenants.set(tenants);
        const firstSlug = tenants[0]?.slug;
        if (firstSlug) {
          this.loadTenant(firstSlug);
        }
      },
      error: () => this.statusMessage.set('ग्रामपंचायत वेबसाइट सूची लोड करता आली नाही.'),
    });
  }

  loadTenant(slug: string): void {
    this.selectedSlug.set(slug);
    this.statusMessage.set('');
    this.tenantContent.getTenantConfig(slug).subscribe({
      next: (config) => {
        if (!config) {
          this.config.set(null);
          this.statusMessage.set('या subdomain साठी वेबसाइट कॉन्फिगरेशन उपलब्ध नाही.');
          return;
        }

        const storedBanner = this.browserWindow?.localStorage.getItem(this.bannerStorageKey(slug));
        if (storedBanner && config.banner.slides[0]) {
          config.banner.slides[0].imageUrl = storedBanner;
        }
        this.config.set(config);
        this.sections.set(this.readSectionSettings(config));
        void this.store.setScope({ gram_panchayat_id: slug, subdomain: slug }).catch((error: unknown) => {
          this.statusMessage.set(error instanceof Error ? error.message : 'ग्रामपंचायत scope सेट करता आला नाही.');
        });
      },
      error: () => {
        this.config.set(null);
        this.statusMessage.set('वेबसाइट तपशील लोड करता आले नाहीत.');
      },
    });
  }

  setSection(key: PublicSectionKey, enabled: boolean): void {
    this.sections.update((sections) =>
      sections.map((section) => (section.key === key ? { ...section, enabled } : section)),
    );
    const config = this.config();
    if (config && key === 'overview') {
      config.statistics.enabled = enabled;
    }
    if (config && key === 'citizenServices') {
      for (const section of config.sections) {
        if (section.type === 'services') {
          section.enabled = enabled;
        }
      }
    }
  }

  async uploadBanner(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      this.statusMessage.set('बॅनरसाठी image फाईल निवडा.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.statusMessage.set('बॅनर फोटो २ MB पेक्षा कमी असावा.');
      return;
    }

    try {
      const dataUrl = await this.readFile(file);
      const config = this.config();
      if (!config) {
        throw new Error('प्रथम ग्रामपंचायत वेबसाइट निवडा.');
      }
      if (!config.banner.slides[0]) {
        config.banner.slides.push({
          imageUrl: dataUrl,
          title: { mr: '', hi: '', en: '' },
          message: { mr: '', hi: '', en: '' },
        });
      } else {
        config.banner.slides[0].imageUrl = dataUrl;
      }
      config.banner.enabled = true;
      this.config.set({ ...config, banner: { ...config.banner, slides: [...config.banner.slides] } });
      this.statusMessage.set('बॅनर फोटो अपलोड झाला. बदल जतन करा.');
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'बॅनर फोटो वाचता आला नाही.');
    }
  }

  removeBanner(): void {
    const config = this.config();
    if (!config?.banner.slides[0]) {
      return;
    }
    config.banner.slides[0].imageUrl = '';
    this.config.set({ ...config, banner: { ...config.banner, slides: [...config.banner.slides] } });
    this.statusMessage.set('बॅनर काढला. बदल जतन करा.');
  }

  save(): void {
    const config = this.config();
    if (!config) {
      this.statusMessage.set('जतन करण्यापूर्वी वेबसाइट निवडा.');
      return;
    }

    this.isSaving.set(true);
    this.statusMessage.set('');
    try {
      this.browserWindow?.localStorage.setItem(this.sectionsStorageKey(config.slug), JSON.stringify(this.sections()));
      const bannerUrl = config.banner.slides[0]?.imageUrl ?? '';
      if (bannerUrl) {
        this.browserWindow?.localStorage.setItem(this.bannerStorageKey(config.slug), bannerUrl);
      } else {
        this.browserWindow?.localStorage.removeItem(this.bannerStorageKey(config.slug));
      }
      this.tenantContent.saveTenantConfig(config).subscribe({
        next: () => {
          this.statusMessage.set('वेबसाइट सेटिंग्ज जतन झाल्या.');
          this.isSaving.set(false);
        },
        error: () => {
          this.statusMessage.set('वेबसाइट सेटिंग्ज जतन करता आल्या नाहीत.');
          this.isSaving.set(false);
        },
      });
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'वेबसाइट सेटिंग्ज जतन करता आल्या नाहीत.');
      this.isSaving.set(false);
    }
  }

  private readSectionSettings(config: TenantSiteConfig): PublicSectionSetting[] {
    const defaults: PublicSectionSetting[] = [
      { ...SECTION_LABELS[0], enabled: config.statistics.enabled },
      {
        ...SECTION_LABELS[1],
        enabled: config.sections.some((section) => section.type === 'services' && section.enabled),
      },
      { ...SECTION_LABELS[2], enabled: false },
      {
        ...SECTION_LABELS[3],
        enabled:
          config.citizenPortal.administrativeOfficials.length +
            config.citizenPortal.panchayatOfficials.length +
            config.citizenPortal.staff.length >
          0,
      },
      { ...SECTION_LABELS[4], enabled: Boolean(config.announcement.title.mr.trim()) },
    ];
    const stored = this.browserWindow?.localStorage.getItem(this.sectionsStorageKey(config.slug));
    if (!stored) {
      return defaults;
    }

    try {
      const parsed: unknown = JSON.parse(stored);
      if (!Array.isArray(parsed)) {
        return defaults;
      }
      return defaults.map((setting) => {
        const persisted = parsed.find(
          (item: unknown) =>
            typeof item === 'object' &&
            item !== null &&
            'key' in item &&
            item.key === setting.key &&
            'enabled' in item &&
            typeof item.enabled === 'boolean',
        );
        return persisted && typeof persisted === 'object' && 'enabled' in persisted
          ? { ...setting, enabled: persisted.enabled as boolean }
          : setting;
      });
    } catch {
      this.browserWindow?.localStorage.removeItem(this.sectionsStorageKey(config.slug));
      return defaults;
    }
  }

  private sectionsStorageKey(slug: string): string {
    return `smart-gp-public-sections:${slug}`;
  }

  private bannerStorageKey(slug: string): string {
    return `smart-gp-public-banner:${slug}`;
  }

  private readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error('फाईल वाचता आली नाही.'));
      reader.readAsDataURL(file);
    });
  }
}
