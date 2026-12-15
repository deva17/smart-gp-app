import { ChangeDetectorRef, Component, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';

import { LogoutFlowService } from '../core/logout-flow.service';
import type { LocalizedText } from '../models/language';
import type {
  CitizenProfile,
  DashboardSection,
  EventStatus,
  PostCategory,
  TenantSiteConfig,
  VillageEvent,
  VillagePost,
} from '../models/tenant-site-config';
import { AuthService } from '../services/auth.service';
import { EventsPostsService } from '../services/events-posts.service';
import { LanguageService } from '../services/language.service';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';
import { TenantMediaService } from '../services/tenant-media.service';
import { AppButtonComponent, LanguageSelectorComponent, SectionHeadingComponent } from '../shared';

interface EventFormDraft {
  title: LocalizedText;
  description: LocalizedText;
  location: LocalizedText;
  status: EventStatus;
  startsAtLocal: string;
  endsAtLocal: string;
  coverImageUrl: string;
  isPublished: boolean;
  isFeatured: boolean;
}

interface PostFormDraft {
  category: PostCategory;
  eventId: string;
  title: LocalizedText;
  body: LocalizedText;
  coverImageUrl: string;
  isPublished: boolean;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function emptyLocalizedText(): LocalizedText {
  return { mr: '', hi: '', en: '' };
}

function toDateTimeLocal(iso?: string | null): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIsoTimestamp(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) {
    return null;
  }
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

@Component({
  selector: 'app-admin-page',
  standalone: true,
  templateUrl: './admin.page.html',
  styleUrls: ['./admin.page.scss'],
  imports: [
    FormsModule,
    IonButton,
    IonContent,
    IonHeader,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    IonTitle,
    IonToggle,
    IonToolbar,
    AppButtonComponent,
    LanguageSelectorComponent,
    SectionHeadingComponent,
  ],
})
export class AdminPage {
  private readonly tenantContent = inject(TenantContentService);
  private readonly eventsPosts = inject(EventsPostsService);
  private readonly tenantMedia = inject(TenantMediaService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly logoutFlow = inject(LogoutFlowService);
  readonly auth = inject(AuthService);
  readonly language = inject(LanguageService);

  tenants: TenantSummary[] = [];
  selectedTenantSlug = '';
  config: TenantSiteConfig | null = null;
  private savedCitizenProfileSnapshot: Pick<
    TenantSiteConfig['citizenPortal'],
    'administrativeOfficials' | 'panchayatOfficials' | 'staff'
  > | null = null;
  saving = false;
  uploadingMedia = false;
  statusMessage = '';
  accessLoaded = false;

  events: VillageEvent[] = [];
  eventsLoading = false;
  eventSaving = false;
  eventStatusMessage = '';
  editingEventId: string | null = null;
  eventDraft: EventFormDraft = this.createEmptyEventDraft();

  posts: VillagePost[] = [];
  postsLoading = false;
  postSaving = false;
  postStatusMessage = '';
  editingPostId: string | null = null;
  postDraft: PostFormDraft = this.createEmptyPostDraft();

  private loadedAccessKey = '';

  constructor() {
    effect(() => {
      if (!this.auth.initialized()) {
        return;
      }

      const user = this.auth.user();
      const profile = this.auth.profile();
      const isSuperAdmin = this.auth.isSuperAdmin();
      const assigned = this.auth.assignedTenants();

      if (!user) {
        this.loadedAccessKey = '';
        this.tenants = [];
        this.config = null;
        this.accessLoaded = false;
        this.cdr.markForCheck();
        return;
      }

      if (!profile) {
        return;
      }

      const accessKey = isSuperAdmin
        ? `super:${profile.id}`
        : `ops:${profile.id}:${assigned.map((t) => t.slug).sort().join(',')}`;

      if (accessKey === this.loadedAccessKey) {
        return;
      }

      this.loadedAccessKey = accessKey;
      this.accessLoaded = true;

      if (isSuperAdmin) {
        this.tenantContent.listTenants().subscribe({
          next: (tenants) => {
            this.tenants = tenants;
            if (tenants.length > 0) {
              const target =
                tenants.find((t) => t.slug === this.selectedTenantSlug)?.slug ?? tenants[0].slug;
              this.loadTenant(target);
            } else {
              this.config = null;
            }
            this.cdr.markForCheck();
          },
          error: () => {
            this.statusMessage = this.language.translate('loadSitesFailed');
            this.cdr.markForCheck();
          },
        });
        return;
      }

      this.tenants = assigned.map((tenant) => ({
        id: tenant.id,
        slug: tenant.slug,
        name: tenant.name,
        villageName: tenant.village_name,
      }));

      if (this.tenants.length > 0) {
        const target =
          this.tenants.find((t) => t.slug === this.selectedTenantSlug)?.slug ?? this.tenants[0].slug;
        this.loadTenant(target);
      } else {
        this.selectedTenantSlug = '';
        this.config = null;
        this.statusMessage = 'No village subdomain is assigned to this account yet.';
      }
      this.cdr.markForCheck();
    });
  }

  async signOut(): Promise<void> {
    await this.logoutFlow.requestLogout();
  }

  loadTenant(slug: string): void {
    this.selectedTenantSlug = slug;
    this.statusMessage = '';
    this.eventStatusMessage = '';
    this.postStatusMessage = '';
    this.resetEventForm();
    this.resetPostForm();

    this.tenantContent.getTenantConfig(slug).subscribe({
      next: (config) => {
        this.config = config;
        this.savedCitizenProfileSnapshot = config ? this.citizenProfileSnapshot(config) : null;
        if (config?.id) {
          void this.loadTenantEventsAndPosts(config.id);
        } else {
          this.events = [];
          this.posts = [];
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.config = null;
        this.savedCitizenProfileSnapshot = null;
        this.events = [];
        this.posts = [];
        this.statusMessage = this.language.translate('loadSiteFailed');
        this.cdr.markForCheck();
      },
    });
  }

  private async loadTenantEventsAndPosts(tenantId: string): Promise<void> {
    this.eventsLoading = true;
    this.postsLoading = true;
    this.cdr.markForCheck();

    try {
      const [events, posts] = await Promise.all([
        this.eventsPosts.listEvents(tenantId),
        this.eventsPosts.listPosts(tenantId),
      ]);
      this.events = events;
      this.posts = posts;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load events and posts.';
      this.eventStatusMessage = message;
      this.postStatusMessage = message;
    } finally {
      this.eventsLoading = false;
      this.postsLoading = false;
      this.cdr.markForCheck();
    }
  }

  moveSection(index: number, offset: -1 | 1): void {
    if (!this.config) {
      return;
    }

    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= this.config.sections.length) {
      return;
    }

    const [section] = this.config.sections.splice(index, 1);
    this.config.sections.splice(targetIndex, 0, section);
  }

  addBannerSlide(): void {
    if (!this.config) {
      return;
    }

    const sharedSlide = this.config.banner.slides[0];
    this.config.banner.slides.push({
      imageUrl: '',
      title: sharedSlide ? { ...sharedSlide.title } : emptyLocalizedText(),
      message: sharedSlide ? { ...sharedSlide.message } : emptyLocalizedText(),
    });
  }

  removeBannerSlide(index: number): void {
    if (!this.config || this.config.banner.slides.length <= 1) {
      return;
    }

    const [removedSlide] = this.config.banner.slides.splice(index, 1);
    if (index === 0 && removedSlide && this.config.banner.slides[0]) {
      this.config.banner.slides[0].title = { ...removedSlide.title };
      this.config.banner.slides[0].message = { ...removedSlide.message };
    }
  }

  parseDocumentList(value: string): string[] {
    return value
      .split(/\r?\n/)
      .map((document) => document.trim())
      .filter(Boolean);
  }

  save(): void {
    if (!this.config) {
      return;
    }

    const profileSnapshot = this.citizenProfileSnapshot(this.config);
    const profilesChanged =
      JSON.stringify(this.savedCitizenProfileSnapshot) !== JSON.stringify(profileSnapshot);
    const administrativeOfficialsChanged =
      JSON.stringify(this.savedCitizenProfileSnapshot?.administrativeOfficials) !==
      JSON.stringify(profileSnapshot.administrativeOfficials);
    const configWithSyncedBanners = this.tenantContent.syncWebsiteManagerBannersFromTenantConfig(this.config);
    const configToSave = profilesChanged
      ? this.tenantContent.syncWebsiteManagerProfilesFromCitizenPortal(
          configWithSyncedBanners,
          this.savedCitizenProfileSnapshot ?? undefined,
        )
      : configWithSyncedBanners;

    this.saving = true;
    this.statusMessage = '';
    this.tenantContent
      .saveTenantConfig(
        configToSave,
        this.auth.user()?.id,
        this.auth.isSuperAdmin(),
        administrativeOfficialsChanged ? configToSave.banner.websiteManager?.adminOfficers : undefined,
      )
      .subscribe({
        next: () => {
          this.savedCitizenProfileSnapshot = profileSnapshot;
          this.statusMessage = 'Website changes saved to Supabase.';
          this.saving = false;
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.statusMessage =
            err instanceof Error ? err.message : this.language.translate('previewSaveFailed');
          this.saving = false;
          this.cdr.markForCheck();
        },
      });
  }

  private citizenProfileSnapshot(
    config: TenantSiteConfig,
  ): Pick<TenantSiteConfig['citizenPortal'], 'administrativeOfficials' | 'panchayatOfficials' | 'staff'> {
    return {
      administrativeOfficials: config.citizenPortal.administrativeOfficials.map((profile) => ({ ...profile })),
      panchayatOfficials: config.citizenPortal.panchayatOfficials.map((profile) => ({ ...profile })),
      staff: config.citizenPortal.staff.map((profile) => ({ ...profile })),
    };
  }

  async uploadBannerImage(event: Event, slideIndex: number): Promise<void> {
    await this.handleImageUpload(event, 'banner', (publicUrl) => {
      if (this.config?.banner.slides[slideIndex]) {
        this.config.banner.slides[slideIndex].imageUrl = publicUrl;
      }
    });
  }

  async uploadStatisticImage(event: Event, cardIndex: number): Promise<void> {
    await this.handleImageUpload(event, 'gallery', (publicUrl) => {
      if (this.config?.statistics.cards[cardIndex]) {
        this.config.statistics.cards[cardIndex].imageUrl = publicUrl;
      }
    });
  }

  async uploadProfilePhoto(event: Event, profile: CitizenProfile): Promise<void> {
    await this.handleImageUpload(event, 'officials', (publicUrl) => {
      profile.photoUrl = publicUrl;
    });
  }

  async uploadEventImage(event: Event): Promise<void> {
    await this.handleImageUpload(event, 'events', (publicUrl) => {
      this.eventDraft.coverImageUrl = publicUrl;
    });
  }

  async uploadPostImage(event: Event): Promise<void> {
    await this.handleImageUpload(event, 'posts', (publicUrl) => {
      this.postDraft.coverImageUrl = publicUrl;
    });
  }

  private async handleImageUpload(
    event: Event,
    folder: 'events' | 'posts' | 'banner' | 'officials' | 'gallery',
    onSuccess: (publicUrl: string) => void,
  ): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.config) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      this.statusMessage = 'Please select a valid image file (JPG, PNG, WebP, AVIF).';
      this.cdr.markForCheck();
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      this.statusMessage = 'Image size must be 5 MB or less.';
      this.cdr.markForCheck();
      return;
    }

    this.uploadingMedia = true;
    this.statusMessage = '';
    this.cdr.markForCheck();

    try {
      const { publicUrl } = await this.tenantMedia.uploadImage(this.config.slug, folder, file);
      onSuccess(publicUrl);
      this.statusMessage = 'Image uploaded successfully.';
    } catch (err) {
      this.statusMessage = err instanceof Error ? err.message : 'Image upload failed.';
    } finally {
      this.uploadingMedia = false;
      this.cdr.markForCheck();
    }
  }

  editEvent(item: VillageEvent): void {
    this.editingEventId = item.id;
    this.eventStatusMessage = '';
    this.eventDraft = {
      title: { ...item.title },
      description: { ...item.description },
      location: { ...item.location },
      status: item.status,
      startsAtLocal: toDateTimeLocal(item.starts_at),
      endsAtLocal: item.ends_at ? toDateTimeLocal(item.ends_at) : '',
      coverImageUrl: item.cover_image_url ?? '',
      isPublished: item.is_published,
      isFeatured: item.is_featured,
    };
    this.cdr.markForCheck();
  }

  resetEventForm(): void {
    this.editingEventId = null;
    this.eventDraft = this.createEmptyEventDraft();
  }

  async saveEvent(): Promise<void> {
    const tenantId = this.config?.id;
    if (!tenantId) {
      return;
    }

    const title = this.normalizeLocalizedText(this.eventDraft.title);
    const startsAt = toIsoTimestamp(this.eventDraft.startsAtLocal);
    if (!title.mr || !startsAt) {
      this.eventStatusMessage = 'Please enter an event title and valid start date/time.';
      this.cdr.markForCheck();
      return;
    }

    this.eventSaving = true;
    this.eventStatusMessage = '';
    this.cdr.markForCheck();

    try {
      const saved = await this.eventsPosts.saveEvent(
        {
          id: this.editingEventId ?? undefined,
          tenant_id: tenantId,
          title,
          description: this.normalizeLocalizedText(this.eventDraft.description),
          location: this.normalizeLocalizedText(this.eventDraft.location),
          status: this.eventDraft.status,
          starts_at: startsAt,
          ends_at: toIsoTimestamp(this.eventDraft.endsAtLocal),
          cover_image_url: this.eventDraft.coverImageUrl.trim() || null,
          is_published: this.eventDraft.isPublished,
          is_featured: this.eventDraft.isFeatured,
        },
        this.auth.user()?.id,
      );

      this.events = this.editingEventId
        ? this.events.map((e) => (e.id === saved.id ? saved : e))
        : [saved, ...this.events];
      this.resetEventForm();
      this.eventStatusMessage = 'Event saved successfully.';
    } catch (err) {
      this.eventStatusMessage = err instanceof Error ? err.message : 'Unable to save event.';
    } finally {
      this.eventSaving = false;
      this.cdr.markForCheck();
    }
  }

  async toggleEventStatus(item: VillageEvent, status: EventStatus): Promise<void> {
    this.eventStatusMessage = '';
    try {
      const updated = await this.eventsPosts.saveEvent(
        {
          id: item.id,
          tenant_id: item.tenant_id,
          title: item.title,
          description: item.description,
          location: item.location,
          status,
          starts_at: item.starts_at,
          ends_at: item.ends_at,
          cover_image_url: item.cover_image_url,
          is_published: item.is_published,
          is_featured: item.is_featured,
        },
        this.auth.user()?.id,
      );
      this.events = this.events.map((e) => (e.id === updated.id ? updated : e));
      this.eventStatusMessage = `Event marked as ${status}.`;
    } catch (err) {
      this.eventStatusMessage = err instanceof Error ? err.message : 'Unable to update event status.';
    } finally {
      this.cdr.markForCheck();
    }
  }

  async deleteEvent(eventId: string): Promise<void> {
    this.eventStatusMessage = '';
    try {
      await this.eventsPosts.deleteEvent(eventId);
      this.events = this.events.filter((e) => e.id !== eventId);
      if (this.editingEventId === eventId) {
        this.resetEventForm();
      }
      this.eventStatusMessage = 'Event deleted.';
    } catch (err) {
      this.eventStatusMessage = err instanceof Error ? err.message : 'Unable to delete event.';
    } finally {
      this.cdr.markForCheck();
    }
  }

  editPost(item: VillagePost): void {
    this.editingPostId = item.id;
    this.postStatusMessage = '';
    this.postDraft = {
      category: item.category,
      eventId: item.event_id ?? '',
      title: { ...item.title },
      body: { ...item.body },
      coverImageUrl: item.cover_image_url ?? '',
      isPublished: item.is_published,
    };
    this.cdr.markForCheck();
  }

  resetPostForm(): void {
    this.editingPostId = null;
    this.postDraft = this.createEmptyPostDraft();
  }

  async savePost(): Promise<void> {
    const tenantId = this.config?.id;
    if (!tenantId) {
      return;
    }

    const title = this.normalizeLocalizedText(this.postDraft.title);
    if (!title.mr) {
      this.postStatusMessage = 'Please enter a post title.';
      this.cdr.markForCheck();
      return;
    }

    this.postSaving = true;
    this.postStatusMessage = '';
    this.cdr.markForCheck();

    try {
      const existing = this.editingPostId ? this.posts.find((p) => p.id === this.editingPostId) : undefined;
      const saved = await this.eventsPosts.savePost(
        {
          id: this.editingPostId ?? undefined,
          tenant_id: tenantId,
          event_id: this.postDraft.eventId || null,
          category: this.postDraft.category,
          title,
          body: this.normalizeLocalizedText(this.postDraft.body),
          cover_image_url: this.postDraft.coverImageUrl.trim() || null,
          is_published: this.postDraft.isPublished,
          published_at: existing?.published_at ?? new Date().toISOString(),
        },
        this.auth.user()?.id,
      );

      this.posts = this.editingPostId
        ? this.posts.map((p) => (p.id === saved.id ? saved : p))
        : [saved, ...this.posts];
      this.resetPostForm();
      this.postStatusMessage = 'Post saved successfully.';
    } catch (err) {
      this.postStatusMessage = err instanceof Error ? err.message : 'Unable to save post.';
    } finally {
      this.postSaving = false;
      this.cdr.markForCheck();
    }
  }

  async deletePost(postId: string): Promise<void> {
    this.postStatusMessage = '';
    try {
      await this.eventsPosts.deletePost(postId);
      this.posts = this.posts.filter((p) => p.id !== postId);
      if (this.editingPostId === postId) {
        this.resetPostForm();
      }
      this.postStatusMessage = 'Post deleted.';
    } catch (err) {
      this.postStatusMessage = err instanceof Error ? err.message : 'Unable to delete post.';
    } finally {
      this.cdr.markForCheck();
    }
  }

  eventTitleById(eventId: string | null): string {
    if (!eventId) {
      return '';
    }
    const found = this.events.find((item) => item.id === eventId);
    return found ? this.language.localize(found.title) : '';
  }

  trackSection(_index: number, section: DashboardSection): string {
    return section.id;
  }

  trackBannerSlide(index: number): number {
    return index;
  }

  trackEvent(_index: number, item: VillageEvent): string {
    return item.id;
  }

  trackPost(_index: number, item: VillagePost): string {
    return item.id;
  }

  private normalizeLocalizedText(text: LocalizedText): LocalizedText {
    const fallback = text.mr.trim() || text.hi.trim() || text.en.trim();
    return {
      mr: text.mr.trim() || fallback,
      hi: text.hi.trim() || fallback,
      en: text.en.trim() || fallback,
    };
  }

  private createEmptyEventDraft(): EventFormDraft {
    return {
      title: emptyLocalizedText(),
      description: emptyLocalizedText(),
      location: emptyLocalizedText(),
      status: 'upcoming',
      startsAtLocal: toDateTimeLocal(),
      endsAtLocal: '',
      coverImageUrl: '',
      isPublished: true,
      isFeatured: false,
    };
  }

  private createEmptyPostDraft(): PostFormDraft {
    return {
      category: 'event_recap',
      eventId: '',
      title: emptyLocalizedText(),
      body: emptyLocalizedText(),
      coverImageUrl: '',
      isPublished: true,
    };
  }
}
