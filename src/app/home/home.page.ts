import { Component, ChangeDetectorRef, EventEmitter, inject, Input, Output, signal, ViewChild } from '@angular/core';
import type { ElementRef, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  personCircleOutline,
  megaphoneOutline,
  homeOutline,
  documentTextOutline,
  peopleOutline,
  newspaperOutline,
  chatbubbleEllipsesOutline,
  callOutline,
  gridOutline,
  settingsOutline,
  arrowForwardOutline,
  locationOutline,
  calendarOutline,
  walletOutline,
  searchOutline,
  pulseOutline,
  timeOutline,
} from 'ionicons/icons';

import type {
  PublicWebsiteConfig,
  TenantSiteConfig,
  TenantStatisticCard,
  WebsiteSection,
  WebsiteSectionField,
  WebsiteSectionKey,
} from '../models/tenant-site-config';
import { LanguageService } from '../services/language.service';
import { TenantContentService } from '../services/tenant-content.service';
import { WebsiteConfigService } from '../services/website-config.service';
import {
  DashboardItemCardComponent,
  LanguageSelectorComponent,
  SectionHeadingComponent,
  SummaryCardComponent,
  TenantBannerCarouselComponent,
} from '../shared';

import { CitizenPortalSectionsComponent } from './citizen-portal-sections.component';
import { GpPortalFooterComponent } from './gp-portal-footer.component';
import { SubdomainBuildingsComponent } from './subdomain-buildings.component';
import { SubdomainLocalBusinessesComponent } from './subdomain-local-businesses.component';

@Component({
  selector: 'app-citizen-dashboard',
  standalone: true,
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [
    IonContent,
    IonIcon,
    IonSpinner,
    FormsModule,
    DashboardItemCardComponent,
    LanguageSelectorComponent,
    SectionHeadingComponent,
    SummaryCardComponent,
    TenantBannerCarouselComponent,
    CitizenPortalSectionsComponent,
    GpPortalFooterComponent,
    SubdomainBuildingsComponent,
    SubdomainLocalBusinessesComponent,
  ],
})
export class CitizenDashboardPage implements OnInit, OnDestroy {
  private readonly tenantContent = inject(TenantContentService);
  private readonly websiteConfigService = inject(WebsiteConfigService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly language = inject(LanguageService);

  @Input() tenantSlug = '';
  @Input() allowTenantSwitch = false;
  @Input() tenantLanding = false;
  @Output() tenantSwitch = new EventEmitter<void>();

  config: TenantSiteConfig | null = null;
  publicWebsite: PublicWebsiteConfig | null = null;
  loading = true;
  loadError = false;
  publicLoadMessage = '';
  menuOpen = false;
  readonly animatedStatisticValues = signal<Record<string, string>>({});
  readonly statisticsVisible = signal(false);
  readonly searchQuery = signal('');

  private statisticsObserver?: IntersectionObserver;
  private animationFrameId = 0;

  @ViewChild('statisticsSection')
  set statisticsSection(section: ElementRef<HTMLElement> | undefined) {
    this.statisticsObserver?.disconnect();
    this.statisticsObserver = undefined;
    this.animatedStatisticValues.set({});
    this.statisticsVisible.set(false);

    if (!section || !this.config?.statistics.enabled || typeof window === 'undefined') {
      return;
    }

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (
      prefersReducedMotion ||
      typeof IntersectionObserver === 'undefined' ||
      typeof requestAnimationFrame === 'undefined'
    ) {
      return;
    }

    const countableStatistics = this.config.statistics.cards.flatMap((card) => {
      const normalizedValue = card.value.replace(/,/g, '').trim();
      if (!/^\d+(?:\.\d+)?$/.test(normalizedValue)) {
        return [];
      }

      const target = Number(normalizedValue);
      if (!Number.isFinite(target)) {
        return [];
      }

      return [
        {
          id: card.id,
          target,
          fractionDigits: Math.min(normalizedValue.split('.')[1]?.length ?? 0, 6),
        },
      ];
    });

    if (countableStatistics.length === 0) {
      return;
    }

    this.animatedStatisticValues.set(Object.fromEntries(countableStatistics.map(({ id }) => [id, '0'])));
    this.statisticsObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          this.statisticsObserver?.disconnect();
          this.statisticsVisible.set(true);
          this.animateStatisticValues(countableStatistics);
        }
      },
      { threshold: 0.25 },
    );
    this.statisticsObserver.observe(section.nativeElement);
  }

  constructor() {
    addIcons({
      personCircleOutline,
      megaphoneOutline,
      homeOutline,
      documentTextOutline,
      peopleOutline,
      newspaperOutline,
      chatbubbleEllipsesOutline,
      callOutline,
      gridOutline,
      settingsOutline,
      arrowForwardOutline,
      locationOutline,
      calendarOutline,
      walletOutline,
      searchOutline,
      pulseOutline,
      timeOutline,
    });
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  get headerLocation(): string {
    const parts = [
      this.language.localize(this.config?.panchayatSamiti),
      this.language.localize(this.config?.district),
    ].filter((part) => part.trim());
    return parts.join(' · ') || this.language.localize(this.config?.subtitle);
  }

  searchPublicPortal(): void {
    const query = this.searchQuery().trim().toLocaleLowerCase();
    const targetId = /(tax|कर|मालमत्ता|संपत्ति|पाणी|जल)/i.test(query)
      ? 'tax-section'
      : /(notice|सूचना|परिपत्रक|नोटिस)/i.test(query)
        ? 'announcements'
        : 'citizen-services';
    document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  closeMenu(): void {
    this.menuOpen = false;
  }

  statisticDisplayValue(card: TenantStatisticCard): string {
    return this.animatedStatisticValues()[card.id] ?? (card.value || '—');
  }

  isPublicSectionVisible(key: WebsiteSectionKey): boolean {
    return (
      !this.tenantLanding || !this.publicWebsite || this.publicWebsite.sections.some((section) => section.key === key)
    );
  }

  hasPublicCitizenPortalSection(): boolean {
    return (
      !this.tenantLanding ||
      !this.publicWebsite ||
      this.publicWebsite.sections.some((section) => ['citizenServices', 'onlineTax', 'officials'].includes(section.key))
    );
  }

  isStatisticsVisible(): boolean {
    if (this.tenantLanding && this.publicWebsite) {
      return this.isPublicSectionVisible('overview');
    }
    return this.config?.statistics.enabled ?? false;
  }

  publicSection(key: WebsiteSectionKey): WebsiteSection | undefined {
    return this.publicWebsite?.sections.find((section) => section.key === key);
  }

  publicFieldValue(field: WebsiteSectionField): string {
    const value = field.value.trim();
    if (!value) return '—';
    return field.type === 'percentage' ? `${value}%` : value;
  }

  ngOnDestroy(): void {
    this.statisticsObserver?.disconnect();
    if (this.animationFrameId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.animationFrameId);
    }
  }

  ngOnInit(): void {
    if (this.tenantLanding) {
      if (!this.tenantSlug) {
        this.loadError = true;
        this.loading = false;
        return;
      }

      this.websiteConfigService.getPublicWebsiteConfig(this.tenantSlug).subscribe({
        next: (website) => {
          this.publicWebsite = website;
          this.config = website?.tenant ?? null;
          this.loading = false;
          this.loadError = false;
          this.publicLoadMessage = '';
          this.cdr.markForCheck();
        },
        error: (error: unknown) => {
          this.loadError = !this.config;
          this.publicLoadMessage =
            error instanceof Error ? error.message : 'सार्वजनिक वेबसाइटची नवीन माहिती लोड करता आली नाही.';
          this.loading = false;
          this.cdr.markForCheck();
        },
      });
      return;
    }

    this.tenantContent.getTenantConfig(this.tenantSlug).subscribe({
      next: (config) => {
        this.config = config;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadError = true;
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  private animateStatisticValues(statistics: { id: string; target: number; fractionDigits: number }[]): void {
    const duration = 1100;
    let startTime: number | undefined;

    const animate = (timestamp: number): void => {
      startTime ??= timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      const nextValues = { ...this.animatedStatisticValues() };

      for (const statistic of statistics) {
        const scale = 10 ** statistic.fractionDigits;
        const currentValue =
          progress === 1 ? statistic.target : Math.floor(statistic.target * easedProgress * scale) / scale;
        nextValues[statistic.id] = new Intl.NumberFormat('en-IN', {
          minimumFractionDigits: statistic.fractionDigits,
          maximumFractionDigits: statistic.fractionDigits,
        }).format(currentValue);
      }

      this.animatedStatisticValues.set(nextValues);
      if (progress < 1) {
        this.animationFrameId = requestAnimationFrame(animate);
      } else {
        this.animationFrameId = 0;
      }
    };

    this.animationFrameId = requestAnimationFrame(animate);
  }
}
