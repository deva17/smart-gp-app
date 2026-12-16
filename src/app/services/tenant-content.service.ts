import { Injectable, inject } from '@angular/core';
import { from, map } from 'rxjs';
import type { Observable } from 'rxjs';

import type {
  CitizenServiceItem,
  GpOfficeBearer,
  GpStaffMember,
  OverviewCard,
  PublicWebsiteConfig,
  TenantSiteConfig,
  WebsiteFooterConfig,
  WebsiteFooterLink,
  WebsiteBannerItem,
  WebsiteManagerData,
  WebsitePersonItem,
  WebsiteSectionField,
} from '../models/tenant-site-config';
import { createDefaultWebsiteFooterConfig } from '../models/website-config.model';

import { SupabaseService } from './supabase.service';

const DEFAULT_DOMAIN = 'smartgpo.in';

export type TenantSummary = Pick<TenantSiteConfig, 'id' | 'slug' | 'domain' | 'name' | 'villageName'>;

@Injectable({ providedIn: 'root' })
export class TenantContentService {
  private readonly supabase = inject(SupabaseService).client;

  listTenants(): Observable<TenantSummary[]> {
    return from(
      this.supabase
        .from('tenants')
        .select('id, slug, domain, name, village_name')
        .eq('is_active', true)
        .order('slug', { ascending: true }),
    ).pipe(
      map(({ data, error }) => {
        if (error) throw error;
        return (data ?? []).map((row) => ({
          id: row.id,
          slug: row.slug,
          domain: row.domain,
          name: row.name,
          villageName: row.village_name,
        }));
      }),
    );
  }

  getTenantConfig(subdomain: string): Observable<TenantSiteConfig | null> {
    const lookup = this.normalizeSubdomain(subdomain);
    const tenantQuery = this.supabase
      .from('tenants')
      .select(
        `id, slug, domain, name, subtitle, village_name,
         config:tenant_site_configs(
           panchayat_samiti, district, state,
           welcome_title, welcome_message, announcement,
           banner, statistics, citizen_portal, summary_cards, sections
         )`,
      )
      .setHeader('Cache-Control', 'no-cache')
      .or(`slug.eq.${lookup.slug},domain.eq.${lookup.domain}`)
      .eq('is_active', true)
      .maybeSingle();
    const globalConfigQuery = this.supabase
      .from('global_website_config')
      .select('admin_officers')
      .setHeader('Cache-Control', 'no-cache')
      .eq('id', 'default')
      .maybeSingle();

    return from(Promise.all([tenantQuery, globalConfigQuery])).pipe(
      map(([tenantResult, globalConfigResult]) => {
        if (tenantResult.error) throw tenantResult.error;
        if (!tenantResult.data) return null;
        if (globalConfigResult.error) throw globalConfigResult.error;
        if (!globalConfigResult.data) {
          throw new Error('Global administrative officials configuration is missing.');
        }

        const storedOfficials = globalConfigResult.data.admin_officers;
        if (!Array.isArray(storedOfficials)) {
          throw new Error('Global administrative officials configuration is invalid.');
        }
        const globalOfficials = storedOfficials.filter(
          (person): person is WebsitePersonItem => this.isWebsitePerson(person),
        );
        if (globalOfficials.length !== storedOfficials.length) {
          throw new Error('Global administrative officials configuration contains invalid records.');
        }

        const data = tenantResult.data;
        const cfg = Array.isArray(data.config) ? data.config[0] : data.config;

        const tenant: TenantSiteConfig = {
          id: data.id,
          domain: data.domain,
          slug: data.slug,
          name: this.localizedText(data.name),
          subtitle: this.localizedText(data.subtitle),
          villageName: this.localizedText(data.village_name),
          panchayatSamiti: this.localizedText(cfg?.panchayat_samiti),
          district: this.localizedText(cfg?.district),
          state: this.localizedText(cfg?.state),
          welcomeTitle: this.localizedText(cfg?.welcome_title),
          welcomeMessage: this.localizedText(cfg?.welcome_message),
          announcement: {
            label: this.localizedText(cfg?.announcement?.label),
            title: this.localizedText(cfg?.announcement?.title),
          },
          banner: cfg?.banner ?? { enabled: false, slides: [] },
          statistics: cfg?.statistics ?? {
            enabled: false,
            title: { mr: '', hi: '', en: '' },
            source: '',
            cards: [],
          },
          citizenPortal: cfg?.citizen_portal ?? {
            certificateServices: [],
            administrativeOfficials: [],
            panchayatOfficials: [],
            staff: [],
          },
          summaryCards: cfg?.summary_cards ?? [],
          sections: cfg?.sections ?? [],
        };
        return this.applyGlobalAdministrativeOfficials(
          this.syncTenantBannerSlidesFromWebsiteManager(tenant),
          globalOfficials,
        );
      }),
    );
  }

  getWebsiteManagerConfig(subdomain: string): Observable<PublicWebsiteConfig | null> {
    return this.getTenantConfig(subdomain).pipe(
      map((tenant) => {
        if (!tenant) return null;
        if (!tenant.id) {
          throw new Error('ग्रामपंचायत database ID उपलब्ध नाही.');
        }

        const scopedSubdomain = this.getTenantSubdomain(tenant);
        const defaults = this.createDefaultWebsiteManagerData(tenant, scopedSubdomain);
        const data = this.mergeWebsiteManagerData(tenant.banner.websiteManager, defaults);
        return { ...data, tenant };
      }),
    );
  }

  getPublicWebsiteConfig(subdomain: string): Observable<PublicWebsiteConfig | null> {
    return this.getWebsiteManagerConfig(subdomain).pipe(
      map((website) => (website ? this.toPublicWebsiteConfig(website) : null)),
    );
  }

  toPublicWebsiteConfig(website: PublicWebsiteConfig): PublicWebsiteConfig {
    const banners = [...website.banners]
      .filter((banner) => banner.visible !== false && banner.imageUrl.trim())
      .sort((left, right) => left.order - right.order);
    const sections = website.sections.filter(
      (section) => section.visible && (section.key !== 'onlineTax' || website.fixedStats.visible),
    ).map((section) => ({
      ...section,
      title: this.displayText(section.title),
      fields: section.fields.map((field) => ({ ...field, label: this.displayText(field.label) })),
    }));
    const slides = banners.map((banner) => ({
      imageUrl: banner.imageUrl,
      title: { mr: banner.caption || '—', hi: banner.caption || '—', en: banner.caption || '—' },
      message: { mr: '', hi: '', en: '' },
    }));
    const visibleCards = website.overviewCards.filter((card) => card.visible);
    const visibleServices = website.citizenServices.filter((service) => service.visible);
    const visibleAdminOfficers = website.adminOfficers.filter((person) => person.visible);
    const visibleOfficeBearers = website.gpOfficeBearers.filter((person) => person.visible);
    const visibleStaff = website.gpStaff.filter((person) => person.visible);
    const storedFooter = this.normalizeFooterConfig(
      website.footer,
      createDefaultWebsiteFooterConfig(website.tenant),
    );
    const footer: WebsiteFooterConfig = {
      ...storedFooter,
      socialLinks: { ...storedFooter.socialLinks },
      quickLinks: storedFooter.quickLinks.filter((link) => link.visible),
      schemeLinks: storedFooter.schemeLinks.filter((link) => link.visible),
    };
    const publicTenant: TenantSiteConfig = {
      ...website.tenant,
      name: this.localizedDisplayText(website.tenant.name),
      subtitle: this.localizedDisplayText(website.tenant.subtitle),
      villageName: this.localizedDisplayText(website.tenant.villageName),
      panchayatSamiti: this.localizedDisplayText(website.tenant.panchayatSamiti),
      district: this.localizedDisplayText(website.tenant.district),
      state: this.localizedDisplayText(website.tenant.state),
      welcomeTitle: this.localizedDisplayText(website.tenant.welcomeTitle),
      welcomeMessage: this.localizedDisplayText(website.tenant.welcomeMessage),
      announcement: {
        label: this.localizedDisplayText(website.tenant.announcement.label),
        title: this.localizedDisplayText(website.tenant.announcement.title),
      },
    };

    return {
      ...website,
      banners,
      sections,
      overviewCards: visibleCards,
      citizenServices: visibleServices,
      adminOfficers: visibleAdminOfficers,
      gpOfficeBearers: visibleOfficeBearers,
      gpStaff: visibleStaff,
      footer,
      tenant: {
        ...publicTenant,
        statistics: {
          ...website.tenant.statistics,
          enabled: sections.some((section) => section.key === 'overview'),
          cards: visibleCards.map((card) => ({
            id: card.id,
            label: {
              mr: this.displayText(card.label),
              hi: this.displayText(card.label),
              en: this.displayText(card.label),
            },
            value: this.displayText(card.value),
            imageUrl:
              website.tenant.statistics.cards.find((statistic) => statistic.id === card.id)?.imageUrl ?? '',
            icon: card.icon || 'stats-chart-outline',
          })),
        },
        citizenPortal: {
          ...website.tenant.citizenPortal,
          certificateServices: visibleServices.map((service) => ({
            id: service.id,
            title: service.title || '—',
            description: service.description.trim() || '—',
            icon: service.icon || 'document-text-outline',
            timeline: '—',
            fee: '—',
            documents: service.description.trim() ? [service.description] : ['—'],
            portalUrl: '',
          })),
          administrativeOfficials: visibleAdminOfficers.map((person) => this.toCitizenProfile(person, '')),
          panchayatOfficials: visibleOfficeBearers.map((person) =>
            this.toCitizenProfile(person, person.mobile),
          ),
          staff: visibleStaff.map((person) => this.toCitizenProfile(person, person.mobile)),
        },
        banner: { ...website.tenant.banner, enabled: slides.length > 0, slides },
      },
    };
  }

  saveWebsiteManagerConfig(
    tenant: TenantSiteConfig,
    data: WebsiteManagerData,
    userId?: string,
    saveGlobalAdministrativeOfficials = true,
  ): Observable<void> {
    if (!tenant.id) {
      throw new Error('Missing tenant id');
    }

    const scopedData: WebsiteManagerData = {
      ...data,
      gram_panchayat_id: tenant.id,
      subdomain: this.getTenantSubdomain(tenant),
      footer: {
        ...data.footer,
        socialLinks: { ...data.footer.socialLinks },
        quickLinks: data.footer.quickLinks.map((link) => ({ ...link })),
        schemeLinks: data.footer.schemeLinks.map((link) => ({ ...link })),
      },
    };
    const citizenPortal = {
      ...tenant.citizenPortal,
      certificateServices: scopedData.citizenServices.map((service) => {
        const existing = tenant.citizenPortal.certificateServices.find((item) => item.id === service.id);
        return {
          ...existing,
          id: service.id,
          title: service.title,
          description: service.description,
          icon: service.icon,
          timeline: existing?.timeline ?? '—',
          fee: existing?.fee ?? '—',
          documents: service.description.trim() ? [service.description] : (existing?.documents ?? []),
          portalUrl: existing?.portalUrl ?? '',
        };
      }),
      administrativeOfficials: scopedData.adminOfficers.map((person) =>
        this.toStoredCitizenProfile(
          person,
          tenant.citizenPortal.administrativeOfficials.find((profile) => profile.id === person.id)?.phone ?? '',
        ),
      ),
      panchayatOfficials: scopedData.gpOfficeBearers.map((person) =>
        this.toStoredCitizenProfile(person, person.mobile),
      ),
      staff: scopedData.gpStaff.map((person) => this.toStoredCitizenProfile(person, person.mobile)),
    };
    const slides = [...scopedData.banners]
      .filter((banner) => banner.visible !== false)
      .sort((left, right) => left.order - right.order)
      .map((banner) => ({
        imageUrl: banner.imageUrl,
        title: { mr: banner.caption, hi: banner.caption, en: banner.caption },
        message: { mr: '', hi: '', en: '' },
      }));
    const noticeText = scopedData.sections
      .find((section) => section.key === 'announcements')
      ?.fields.find((field) => field.id === 'notice-text')?.value;
    const overviewSection = scopedData.sections.find((section) => section.key === 'overview');
    const statistics = {
      ...tenant.statistics,
      enabled: overviewSection?.visible ?? tenant.statistics.enabled,
      title: overviewSection
        ? { ...tenant.statistics.title, mr: overviewSection.title }
        : tenant.statistics.title,
      cards: scopedData.overviewCards.map((card) => {
        const existing = tenant.statistics.cards.find((item) => item.id === card.id);
        return {
          id: card.id,
          label: { ...(existing?.label ?? { mr: '', hi: '', en: '' }), mr: card.label },
          value: card.value,
          imageUrl: existing?.imageUrl ?? '',
          icon: card.icon,
        };
      }),
    };
    return this.saveTenantConfig(
      {
        ...tenant,
        statistics,
        announcement:
          noticeText === undefined
            ? tenant.announcement
            : {
                ...tenant.announcement,
                title: { ...tenant.announcement.title, mr: noticeText },
              },
        banner: {
          ...tenant.banner,
          enabled: slides.length > 0,
          slides,
          websiteManager: scopedData,
        },
        citizenPortal,
      },
      userId,
      false,
      saveGlobalAdministrativeOfficials ? scopedData.adminOfficers : undefined,
    );
  }

  syncWebsiteManagerProfilesFromCitizenPortal(
    config: TenantSiteConfig,
    previousProfiles?: Pick<
      TenantSiteConfig['citizenPortal'],
      'administrativeOfficials' | 'panchayatOfficials' | 'staff'
    >,
  ): TenantSiteConfig {
    const subdomain = this.getTenantSubdomain(config);
    const manager = config.banner.websiteManager ?? this.createDefaultWebsiteManagerData(config, subdomain);
    const adminIds = new Set(config.citizenPortal.administrativeOfficials.map((person) => person.id));
    const bearerIds = new Set(config.citizenPortal.panchayatOfficials.map((person) => person.id));
    const staffIds = new Set(config.citizenPortal.staff.map((person) => person.id));

    return {
      ...config,
      banner: {
        ...config.banner,
        websiteManager: {
          ...manager,
          gram_panchayat_id: config.id ?? '',
          subdomain,
          adminOfficers: [
            ...config.citizenPortal.administrativeOfficials.map((person) => {
              const previous = manager.adminOfficers.find((item) => item.id === person.id);
              if (previous && !this.wasCitizenProfileEdited(person, previousProfiles?.administrativeOfficials)) {
                return previous;
              }
              return {
                ...(previous ?? {}),
                id: person.id,
                photoUrl: person.photoUrl,
                name: person.name,
                designation: person.role,
                visible: previous?.visible ?? true,
              };
            }),
            ...manager.adminOfficers.filter((person) => !adminIds.has(person.id)),
          ],
          gpOfficeBearers: [
            ...config.citizenPortal.panchayatOfficials.map((person) => {
              const previous = manager.gpOfficeBearers.find((item) => item.id === person.id);
              if (previous && !this.wasCitizenProfileEdited(person, previousProfiles?.panchayatOfficials)) {
                return previous;
              }
              return {
                ...(previous ?? {}),
                id: person.id,
                photoUrl: person.photoUrl,
                name: person.name,
                designation: person.role,
                mobile: person.phone,
                visible: previous?.visible ?? true,
              };
            }),
            ...manager.gpOfficeBearers.filter((person) => !bearerIds.has(person.id)),
          ],
          gpStaff: [
            ...config.citizenPortal.staff.map((person) => {
              const previous = manager.gpStaff.find((item) => item.id === person.id);
              if (previous && !this.wasCitizenProfileEdited(person, previousProfiles?.staff)) {
                return previous;
              }
              return {
                ...(previous ?? {}),
                id: person.id,
                photoUrl: person.photoUrl,
                name: person.name,
                designation: person.role,
                mobile: person.phone,
                visible: previous?.visible ?? true,
              };
            }),
            ...manager.gpStaff.filter((person) => !staffIds.has(person.id)),
          ],
        },
      },
    };
  }

  syncWebsiteManagerBannersFromTenantConfig(config: TenantSiteConfig): TenantSiteConfig {
    const subdomain = this.getTenantSubdomain(config);
    const defaults = this.createDefaultWebsiteManagerData(config, subdomain);
    const manager = this.mergeWebsiteManagerData(config.banner.websiteManager, defaults);
    const previousBanners = [...manager.banners].sort((left, right) => left.order - right.order);
    const banners = config.banner.enabled
      ? config.banner.slides.map((slide, index) => {
          const previous = previousBanners[index];
          return {
            ...previous,
            id: previous?.id ?? `existing-${config.slug}-${index + 1}`,
            imageUrl: slide.imageUrl,
            caption: slide.title.mr || slide.message.mr,
            order: index + 1,
          };
        })
      : [];

    return {
      ...config,
      banner: {
        ...config.banner,
        websiteManager: {
          ...manager,
          gram_panchayat_id: config.id ?? '',
          subdomain,
          banners,
        },
      },
    };
  }

  saveTenantConfig(
    config: TenantSiteConfig,
    userId?: string,
    updateTenantIdentity = false,
    globalAdministrativeOfficials?: WebsitePersonItem[],
  ): Observable<void> {
    if (!config.id) {
      throw new Error('Missing tenant id');
    }

    const saveTask = async (): Promise<void> => {
      if (globalAdministrativeOfficials) {
        const { error: globalError } = await this.supabase
          .from('global_website_config')
          .upsert(
            { id: 'default', admin_officers: globalAdministrativeOfficials },
            { onConflict: 'id' },
          )
          .select('id')
          .single();
        if (globalError) throw globalError;
      }

      const { error: cfgError } = await this.supabase
        .from('tenant_site_configs')
        .upsert(
          {
            tenant_id: config.id,
            panchayat_samiti: config.panchayatSamiti,
            district: config.district,
            state: config.state,
            welcome_title: config.welcomeTitle,
            welcome_message: config.welcomeMessage,
            announcement: config.announcement,
            banner: config.banner,
            statistics: config.statistics,
            citizen_portal: config.citizenPortal,
            summary_cards: config.summaryCards,
            sections: config.sections,
            updated_by: userId ?? null,
          },
          { onConflict: 'tenant_id' },
        )
        .select('tenant_id')
        .single();

      if (cfgError) throw cfgError;

      // Only super_admin can update public.tenants (enforced by RLS)
      if (updateTenantIdentity) {
        const { error: tenantError } = await this.supabase
          .from('tenants')
          .update({
            name: config.name,
            subtitle: config.subtitle,
            village_name: config.villageName,
          })
          .eq('id', config.id!);
        if (tenantError) throw tenantError;
      }
    };

    return from(saveTask());
  }

  private applyGlobalAdministrativeOfficials(
    tenant: TenantSiteConfig,
    officials: WebsitePersonItem[],
  ): TenantSiteConfig {
    const phoneById = new Map(
      tenant.citizenPortal.administrativeOfficials.map((person) => [person.id, person.phone]),
    );
    const citizenPortalOfficials = officials.map((person) =>
      this.toStoredCitizenProfile(person, phoneById.get(person.id) ?? ''),
    );
    const websiteManager = tenant.banner.websiteManager
      ? { ...tenant.banner.websiteManager, adminOfficers: officials }
      : undefined;

    return {
      ...tenant,
      citizenPortal: {
        ...tenant.citizenPortal,
        administrativeOfficials: citizenPortalOfficials,
      },
      banner: websiteManager
        ? { ...tenant.banner, websiteManager }
        : tenant.banner,
    };
  }

  private syncTenantBannerSlidesFromWebsiteManager(config: TenantSiteConfig): TenantSiteConfig {
    const manager = config.banner.websiteManager;
    if (
      !manager ||
      !Array.isArray(manager.banners) ||
      !manager.banners.every((banner) => this.isWebsiteBannerItem(banner))
    ) {
      return config;
    }

    const slides = [...manager.banners]
      .sort((left, right) => left.order - right.order)
      .map((banner) => ({
        imageUrl: banner.imageUrl,
        title: { mr: banner.caption, hi: banner.caption, en: banner.caption },
        message: { mr: '', hi: '', en: '' },
      }));
    return {
      ...config,
      banner: { ...config.banner, enabled: slides.length > 0, slides },
    };
  }

  private normalizeSubdomain(value: string): { domain: string; slug: string } {
    const domain = value.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0]?.replace(/\.$/, '') ?? '';
    if (!/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(domain)) {
      throw new Error('वैध subdomain आवश्यक आहे.');
    }

    const rootSuffix = `.${DEFAULT_DOMAIN}`;
    const slug = domain.endsWith(rootSuffix) ? domain.slice(0, -rootSuffix.length) : domain;
    return { domain, slug };
  }

  private localizedText(value: unknown): TenantSiteConfig['name'] {
    const localized = this.isRecord(value) ? value : {};
    return {
      mr: typeof localized['mr'] === 'string' ? localized['mr'] : '',
      hi: typeof localized['hi'] === 'string' ? localized['hi'] : '',
      en: typeof localized['en'] === 'string' ? localized['en'] : '',
    };
  }

  private getTenantSubdomain(tenant: TenantSiteConfig): string {
    const domain = tenant.domain?.trim().toLowerCase();
    if (!domain || domain === DEFAULT_DOMAIN || domain === tenant.slug) {
      return `${tenant.slug}.${DEFAULT_DOMAIN}`;
    }
    return domain;
  }

  private createDefaultWebsiteManagerData(tenant: TenantSiteConfig, subdomain: string): WebsiteManagerData {
    const statisticFields: WebsiteSectionField[] = tenant.statistics.cards.map((card) => ({
      id: card.id,
      label: card.label.mr,
      type: 'number',
      value: card.value,
      optional: true,
    }));

    return {
      gram_panchayat_id: tenant.id ?? '',
      subdomain,
      banners: (tenant.banner.enabled ? tenant.banner.slides : []).map((slide, index) => ({
        id: `existing-${tenant.slug}-${index + 1}`,
        imageUrl: slide.imageUrl,
        caption: slide.title.mr || slide.message.mr,
        order: index + 1,
        visible: true,
      })),
      overviewCards: tenant.statistics.cards.map((card) => ({
        id: card.id,
        label: card.label.mr,
        value: card.value,
        icon: card.icon,
        visible: true,
      })),
      citizenServices: tenant.citizenPortal.certificateServices.map((service) => ({
        id: service.id,
        title: service.title,
        description: service.documents.join(' · '),
        icon: service.icon,
        visible: true,
      })),
      adminOfficers: tenant.citizenPortal.administrativeOfficials.map((person) => ({
        id: person.id,
        photoUrl: person.photoUrl,
        name: person.name,
        designation: person.role,
        visible: true,
      })),
      gpOfficeBearers: tenant.citizenPortal.panchayatOfficials.map((person) => ({
        id: person.id,
        photoUrl: person.photoUrl,
        name: person.name,
        designation: person.role,
        mobile: person.phone,
        visible: true,
      })),
      gpStaff: tenant.citizenPortal.staff.map((person) => ({
        id: person.id,
        photoUrl: person.photoUrl,
        name: person.name,
        designation: person.role,
        mobile: person.phone,
        visible: true,
      })),
      footer: createDefaultWebsiteFooterConfig(tenant),
      fixedStats: { visible: false },
      sections: [
        {
          key: 'overview',
          title: tenant.statistics.title.mr || 'ग्रामपंचायत एका नजरेत',
          visible: tenant.statistics.enabled,
          fields: [
            ...statisticFields,
            {
              id: 'literacy-percentage',
              label: 'साक्षरता',
              type: 'percentage',
              value: '',
              optional: true,
            },
          ],
        },
        {
          key: 'citizenServices',
          title: 'नागरिक सेवा व दाखले',
          visible: tenant.sections.some((section) => section.type === 'services' && section.enabled),
          fields: [
            {
              id: 'service-count',
              label: 'उपलब्ध सेवा',
              type: 'number',
              value: String(tenant.citizenPortal.certificateServices.length),
              optional: true,
            },
            { id: 'service-notice', label: 'सेवा सूचना', type: 'text', value: '', optional: true },
          ],
        },
        {
          key: 'onlineTax',
          title: 'ऑनलाइन कर भरणा',
          visible: false,
          fields: [
            { id: 'tax-payers', label: 'करदाते', type: 'number', value: '', optional: true },
            { id: 'tax-collection', label: 'कर वसुली', type: 'percentage', value: '', optional: true },
            { id: 'tax-notice', label: 'कर सूचना', type: 'text', value: '', optional: true },
          ],
        },
        {
          key: 'officials',
          title: 'पदाधिकारी व कर्मचारी',
          visible:
            tenant.citizenPortal.administrativeOfficials.length +
              tenant.citizenPortal.panchayatOfficials.length +
              tenant.citizenPortal.staff.length >
            0,
          fields: [
            {
              id: 'official-count',
              label: 'पदाधिकारी व कर्मचारी',
              type: 'number',
              value: String(
                tenant.citizenPortal.administrativeOfficials.length +
                  tenant.citizenPortal.panchayatOfficials.length +
                  tenant.citizenPortal.staff.length,
              ),
              optional: true,
            },
            { id: 'official-notice', label: 'संपर्क सूचना', type: 'text', value: '', optional: true },
          ],
        },
        {
          key: 'announcements',
          title: 'महत्त्वाच्या सूचना',
          visible: Boolean(tenant.announcement.title.mr.trim()),
          fields: [
            {
              id: 'notice-text',
              label: 'सूचना मजकूर',
              type: 'text',
              value: tenant.announcement.title.mr,
              optional: true,
            },
          ],
        },
      ],
    };
  }

  private mergeWebsiteManagerData(value: unknown, defaults: WebsiteManagerData): WebsiteManagerData {
    if (!this.isRecord(value)) return defaults;

    const storedBanners = Array.isArray(value['banners'])
      ? value['banners'].filter((item): item is WebsiteBannerItem => this.isWebsiteBannerItem(item))
      : defaults.banners;
    const storedOverviewCards = Array.isArray(value['overviewCards'])
      ? value['overviewCards'].filter((item): item is OverviewCard => this.isOverviewCard(item))
      : defaults.overviewCards;
    const storedCitizenServices = Array.isArray(value['citizenServices'])
      ? value['citizenServices'].filter((item): item is CitizenServiceItem => this.isCitizenService(item))
      : defaults.citizenServices;
    const storedAdminOfficers = Array.isArray(value['adminOfficers'])
      ? value['adminOfficers'].filter((item): item is WebsitePersonItem => this.isWebsitePerson(item))
      : defaults.adminOfficers;
    const storedOfficeBearers = Array.isArray(value['gpOfficeBearers'])
      ? value['gpOfficeBearers'].filter((item): item is GpOfficeBearer => this.isOfficeBearer(item))
      : defaults.gpOfficeBearers;
    const storedStaff = Array.isArray(value['gpStaff'])
      ? value['gpStaff'].filter((item): item is GpStaffMember => this.isOfficeBearer(item))
      : defaults.gpStaff;
    const storedSections = Array.isArray(value['sections']) ? value['sections'] : [];
    const footer = this.normalizeFooterConfig(value['footer'], defaults.footer);

    const sections = defaults.sections.map((section) => {
      const stored = storedSections.find(
        (item): item is Record<string, unknown> => this.isRecord(item) && item['key'] === section.key,
      );
      if (!stored) return section;

      const storedFields = Array.isArray(stored['fields']) ? stored['fields'] : [];
      return {
        ...section,
        title: typeof stored['title'] === 'string' ? stored['title'] : section.title,
        visible: typeof stored['visible'] === 'boolean' ? stored['visible'] : section.visible,
        fields: section.fields.map((field) => {
          const storedField = storedFields.find(
            (item): item is Record<string, unknown> => this.isRecord(item) && item['id'] === field.id,
          );
          return storedField && typeof storedField['value'] === 'string'
            ? { ...field, value: storedField['value'] }
            : field;
        }),
      };
    });

    return {
      gram_panchayat_id: defaults.gram_panchayat_id,
      subdomain: defaults.subdomain,
      banners: storedBanners,
      overviewCards: storedOverviewCards,
      citizenServices: storedCitizenServices,
      fixedStats:
        this.isRecord(value['fixedStats']) && typeof value['fixedStats']['visible'] === 'boolean'
          ? { visible: value['fixedStats']['visible'] }
          : { visible: this.getSectionVisibility(storedSections, 'onlineTax', defaults.fixedStats.visible) },
      adminOfficers: storedAdminOfficers,
      gpOfficeBearers: storedOfficeBearers,
      gpStaff: storedStaff,
      sections,
      footer,
    };
  }

  private normalizeFooterConfig(value: unknown, defaults: WebsiteFooterConfig): WebsiteFooterConfig {
    if (!this.isRecord(value)) return defaults;

    const text = (key: keyof Omit<WebsiteFooterConfig, 'visible' | 'showNewsletter' | 'socialLinks' | 'quickLinks' | 'schemeLinks'>) =>
      typeof value[key] === 'string' ? (value[key] as string) : defaults[key];
    const social = this.isRecord(value['socialLinks']) ? value['socialLinks'] : {};
    const links = (key: 'quickLinks' | 'schemeLinks'): WebsiteFooterLink[] =>
      Array.isArray(value[key])
        ? (value[key] as unknown[]).filter((item): item is WebsiteFooterLink => this.isWebsiteFooterLink(item))
        : defaults[key].map((item) => ({ ...item }));

    return {
      visible: typeof value['visible'] === 'boolean' ? value['visible'] : defaults.visible,
      showNewsletter:
        typeof value['showNewsletter'] === 'boolean' ? value['showNewsletter'] : defaults.showNewsletter,
      newsletterTitle: text('newsletterTitle'),
      helplineNumbers: text('helplineNumbers'),
      officeHours: text('officeHours'),
      officeAddress: text('officeAddress'),
      email: text('email'),
      officerName: text('officerName'),
      officerDesignation: text('officerDesignation'),
      taglineBadge: text('taglineBadge'),
      socialLinks: {
        facebook: typeof social['facebook'] === 'string' ? social['facebook'] : defaults.socialLinks.facebook,
        twitter: typeof social['twitter'] === 'string' ? social['twitter'] : defaults.socialLinks.twitter,
        youtube: typeof social['youtube'] === 'string' ? social['youtube'] : defaults.socialLinks.youtube,
        instagram: typeof social['instagram'] === 'string' ? social['instagram'] : defaults.socialLinks.instagram,
        whatsapp: typeof social['whatsapp'] === 'string' ? social['whatsapp'] : defaults.socialLinks.whatsapp,
      },
      quickLinks: links('quickLinks'),
      schemeLinks: links('schemeLinks'),
      copyrightText: text('copyrightText'),
      poweredByText: text('poweredByText'),
    };
  }

  private getSectionVisibility(value: unknown, key: string, fallback: boolean): boolean {
    if (!Array.isArray(value)) return fallback;
    const section = value.find((item) => this.isRecord(item) && item['key'] === key);
    return this.isRecord(section) && typeof section['visible'] === 'boolean' ? section['visible'] : fallback;
  }

  private toCitizenProfile(
    person: WebsitePersonItem | GpOfficeBearer | GpStaffMember,
    phone: string,
  ): TenantSiteConfig['citizenPortal']['administrativeOfficials'][number] {
    return {
      id: person.id,
      name: person.name || '—',
      role: person.designation || '—',
      photoUrl: person.photoUrl,
      phone,
    };
  }

  private toStoredCitizenProfile(
    person: WebsitePersonItem | GpOfficeBearer | GpStaffMember,
    phone: string,
  ): TenantSiteConfig['citizenPortal']['administrativeOfficials'][number] {
    return {
      id: person.id,
      name: person.name,
      role: person.designation,
      photoUrl: person.photoUrl,
      phone,
    };
  }

  private wasCitizenProfileEdited(
    profile: TenantSiteConfig['citizenPortal']['administrativeOfficials'][number],
    previousProfiles?: TenantSiteConfig['citizenPortal']['administrativeOfficials'],
  ): boolean {
    const previous = previousProfiles?.find((item) => item.id === profile.id);
    return !previous || JSON.stringify(profile) !== JSON.stringify(previous);
  }

  private isWebsiteBannerItem(value: unknown): value is WebsiteBannerItem {
    return (
      this.isRecord(value) &&
      typeof value['id'] === 'string' &&
      typeof value['imageUrl'] === 'string' &&
      typeof value['caption'] === 'string' &&
      typeof value['order'] === 'number' &&
      Number.isFinite(value['order']) &&
      (value['storagePath'] === undefined || typeof value['storagePath'] === 'string') &&
      (value['visible'] === undefined || typeof value['visible'] === 'boolean')
    );
  }

  private isOverviewCard(value: unknown): value is OverviewCard {
    return (
      this.isRecord(value) &&
      typeof value['id'] === 'string' &&
      typeof value['label'] === 'string' &&
      typeof value['value'] === 'string' &&
      typeof value['icon'] === 'string' &&
      typeof value['visible'] === 'boolean'
    );
  }

  private isCitizenService(value: unknown): value is CitizenServiceItem {
    return (
      this.isRecord(value) &&
      typeof value['id'] === 'string' &&
      typeof value['title'] === 'string' &&
      typeof value['description'] === 'string' &&
      typeof value['icon'] === 'string' &&
      typeof value['visible'] === 'boolean'
    );
  }

  private isWebsitePerson(value: unknown): value is WebsitePersonItem {
    return (
      this.isRecord(value) &&
      typeof value['id'] === 'string' &&
      typeof value['photoUrl'] === 'string' &&
      typeof value['name'] === 'string' &&
      typeof value['designation'] === 'string' &&
      typeof value['visible'] === 'boolean'
    );
  }

  private isOfficeBearer(value: unknown): value is GpOfficeBearer | GpStaffMember {
    return this.isRecord(value) && typeof value['mobile'] === 'string' && this.isWebsitePerson(value);
  }

  private isWebsiteFooterLink(value: unknown): value is WebsiteFooterLink {
    return (
      this.isRecord(value) &&
      typeof value['id'] === 'string' &&
      typeof value['label'] === 'string' &&
      typeof value['url'] === 'string' &&
      typeof value['visible'] === 'boolean'
    );
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
  }

  private displayText(value: string): string {
    return value.trim() || '—';
  }

  private localizedDisplayText(value: TenantSiteConfig['name']): TenantSiteConfig['name'] {
    return {
      mr: this.displayText(value.mr),
      hi: this.displayText(value.hi),
      en: this.displayText(value.en),
    };
  }
}
