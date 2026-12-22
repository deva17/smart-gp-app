import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  cameraOutline,
  closeOutline,
  copyOutline,
  eyeOffOutline,
  eyeOutline,
  logOutOutline,
  saveOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';

import { GpStoreService } from '../core/gp-store.service';
import { LogoutFlowService } from '../core/logout-flow.service';
import type { TenantSiteConfig } from '../models/tenant-site-config';
import { AuthService } from '../services/auth.service';
import { SupabaseService } from '../services/supabase.service';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';

interface OperatorProfile {
  name: string;
  role: 'ग्रामपंचायत अधिकारी' | 'ऑपरेटर';
  photo: string;
  tenantSlug: string;
}

const PROFILE_STORAGE_KEY = 'smart-gp-operator-profile';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  templateUrl: './profile.page.html',
  styleUrl: './profile.page.scss',
  imports: [FormsModule, IonButton, IonContent, IonIcon],
})
export class ProfilePage implements OnInit, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly browserWindow = this.document.defaultView;
  private readonly auth = inject(AuthService);
  private readonly tenantContent = inject(TenantContentService);
  private readonly store = inject(GpStoreService);
  private readonly supabase = inject(SupabaseService);
  private readonly logoutFlow = inject(LogoutFlowService);

  readonly tenants = signal<TenantSummary[]>([]);
  readonly config = signal<TenantSiteConfig | null>(null);
  readonly selectedSlug = signal('');
  readonly profile = signal<OperatorProfile>({
    name: '',
    role: 'ग्रामपंचायत अधिकारी',
    photo: '',
    tenantSlug: '',
  });
  readonly tenantName = computed(() => this.config()?.villageName.mr || this.config()?.name.mr || '—');
  readonly isSaving = signal(false);
  readonly isChangingPassword = signal(false);
  readonly statusMessage = signal('');
  readonly passwordMessage = signal('');
  readonly photoPreviewUrl = signal('');
  readonly showNewPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly recentlySetPassword = signal('');
  readonly showRecentlySetPassword = signal(false);

  newPassword = '';
  confirmPassword = '';
  private selectedPhoto: File | null = null;
  private photoPreviewObjectUrl = '';

  constructor() {
    addIcons({
      cameraOutline,
      closeOutline,
      copyOutline,
      eyeOffOutline,
      eyeOutline,
      logOutOutline,
      saveOutline,
      shieldCheckmarkOutline,
    });
  }

  ngOnInit(): void {
    this.readProfile();
    const avatarUrl = this.auth.profile()?.avatar_url;
    if (avatarUrl) {
      this.profile.update((profile) => ({ ...profile, photo: avatarUrl }));
    }

    if (!this.auth.isSuperAdmin()) {
      const assignedTenantOptions = new Map<string, TenantSummary>();
      for (const assignment of this.auth.assignments()) {
        if (!assignment.is_active || !assignment.tenant || assignment.tenant.id !== assignment.tenant_id) {
          continue;
        }

        const tenant = assignment.tenant;
        assignedTenantOptions.set(assignment.tenant_id, {
          id: tenant.id,
          slug: tenant.slug,
          domain: tenant.domain,
          name: tenant.name,
          villageName: tenant.village_name,
        });
      }
      this.setAvailableTenants([...assignedTenantOptions.values()]);
      return;
    }

    this.tenantContent.listTenants().subscribe({
      next: (tenants) => this.setAvailableTenants(tenants),
      error: () => this.statusMessage.set('ग्रामपंचायत माहिती लोड करता आली नाही.'),
    });
  }

  ngOnDestroy(): void {
    this.releasePhotoPreview();
  }

  loadTenant(slug: string): void {
    if (!this.tenants().some((tenant) => tenant.slug === slug)) {
      return;
    }

    this.selectedSlug.set(slug);
    this.tenantContent.getTenantConfig(slug).subscribe({
      next: (config) => {
        this.config.set(config);
        if (config) {
          this.profile.update((profile) => ({ ...profile, tenantSlug: slug }));
          void this.store.setScope({ gram_panchayat_id: slug, subdomain: slug }).catch((error: unknown) => {
            this.statusMessage.set(error instanceof Error ? error.message : 'ग्रामपंचायत scope सेट करता आला नाही.');
          });
        }
      },
      error: () => this.statusMessage.set('ग्रामपंचायत तपशील मिळवता आले नाहीत.'),
    });
  }

  async saveProfile(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const profile = this.profile();
    if (!profile.name.trim() || !profile.tenantSlug) {
      this.statusMessage.set('नाव आणि ग्रामपंचायत निवडणे आवश्यक आहे.');
      return;
    }

    this.isSaving.set(true);
    try {
      let photoWasSaved = false;
      if (this.selectedPhoto) {
        const userId = this.auth.user()?.id;
        if (!userId) {
          throw new Error('फोटो जतन करण्यासाठी सक्रिय खाते सत्र आवश्यक आहे.');
        }

        const photoUrl = await this.saveProfilePhoto(userId, this.selectedPhoto);
        this.profile.update((currentProfile) => ({ ...currentProfile, photo: photoUrl }));
        this.auth.profile.update((authProfile) =>
          authProfile ? { ...authProfile, avatar_url: photoUrl } : authProfile,
        );
        this.selectedPhoto = null;
        this.releasePhotoPreview();
        photoWasSaved = true;
      }

      const savedProfile = this.profile();
      this.browserWindow?.localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify({ ...savedProfile, name: savedProfile.name.trim() }),
      );
      this.profile.update((currentProfile) => ({ ...currentProfile, name: currentProfile.name.trim() }));
      this.statusMessage.set(
        photoWasSaved ? 'फोटो Supabase मध्ये आणि प्रोफाईल या डिव्हाइसवर जतन झाले.' : 'प्रोफाईल या डिव्हाइसवर जतन झाले.',
      );
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'प्रोफाईल जतन करता आले नाही.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async changePassword(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.isChangingPassword()) {
      return;
    }

    this.passwordMessage.set('');
    if (this.newPassword.length < 8) {
      this.passwordMessage.set('नवीन पासवर्ड किमान ८ अक्षरांचा असावा.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.passwordMessage.set('दोन्ही पासवर्ड जुळत नाहीत.');
      return;
    }

    const newPassword = this.newPassword;
    this.isChangingPassword.set(true);
    try {
      const { data, error: sessionError } = await this.supabase.client.auth.getSession();
      if (sessionError) {
        console.error('Supabase session check failed:', sessionError.message);
        this.passwordMessage.set('सक्रिय खाते सत्र तपासता आले नाही. कृपया पुन्हा लॉगिन करून प्रयत्न करा.');
        return;
      }
      if (!data.session) {
        this.passwordMessage.set('सक्रिय खाते सत्र उपलब्ध नाही. कृपया पुन्हा लॉगिन करून प्रयत्न करा.');
        return;
      }

      const { error } = await this.supabase.client.auth.updateUser({ password: newPassword });
      if (error) {
        console.error('Supabase password update failed:', error.message);
        this.passwordMessage.set('पासवर्ड बदलता आला नाही. कृपया पुन्हा प्रयत्न करा.');
        return;
      }

      this.newPassword = '';
      this.confirmPassword = '';
      this.showNewPassword.set(false);
      this.showConfirmPassword.set(false);
      this.recentlySetPassword.set(newPassword);
      this.showRecentlySetPassword.set(false);
      this.passwordMessage.set('पासवर्ड यशस्वीपणे बदलला.');
    } catch (error) {
      console.error('Supabase password update failed:', error instanceof Error ? error.message : String(error));
      this.passwordMessage.set('पासवर्ड बदलता आला नाही. कृपया पुन्हा प्रयत्न करा.');
    } finally {
      this.isChangingPassword.set(false);
    }
  }

  async logout(): Promise<void> {
    await this.logoutFlow.requestLogout();
  }

  updateName(name: string): void {
    this.profile.update((profile) => ({ ...profile, name }));
  }

  updateRole(role: string): void {
    if (role === 'ग्रामपंचायत अधिकारी' || role === 'ऑपरेटर') {
      this.profile.update((profile) => ({ ...profile, role }));
    }
  }

  async uploadPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (file.type !== 'image/jpeg' && file.type !== 'image/png') {
      this.statusMessage.set('फक्त JPEG किंवा PNG फोटो निवडा.');
      return;
    }
    if (file.size > 1024 * 1024) {
      this.statusMessage.set('फोटोचा आकार १ MB किंवा त्यापेक्षा कमी असावा.');
      return;
    }

    const urlApi = this.browserWindow?.URL;
    if (!urlApi) {
      this.statusMessage.set('या ब्राउझरमध्ये फोटो पूर्वदृश्य दाखवता येत नाही.');
      return;
    }

    try {
      const previewUrl = urlApi.createObjectURL(file);
      this.releasePhotoPreview();
      this.selectedPhoto = file;
      this.photoPreviewObjectUrl = previewUrl;
      this.photoPreviewUrl.set(previewUrl);
      this.statusMessage.set('फोटो निवडला. Supabase मध्ये जतन करण्यासाठी प्रोफाईल जतन करा.');
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'फोटो पूर्वदृश्य तयार करता आला नाही.');
    }
  }

  toggleNewPasswordVisibility(): void {
    this.showNewPassword.update((visible) => !visible);
  }

  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword.update((visible) => !visible);
  }

  toggleRecentlySetPasswordVisibility(): void {
    this.showRecentlySetPassword.update((visible) => !visible);
  }

  async copyRecentlySetPassword(): Promise<void> {
    const password = this.recentlySetPassword();
    const clipboard = this.browserWindow?.navigator.clipboard;
    if (!password) {
      return;
    }
    if (!clipboard) {
      this.passwordMessage.set('या ब्राउझरमध्ये क्लिपबोर्ड सुविधा उपलब्ध नाही.');
      return;
    }

    try {
      await clipboard.writeText(password);
      this.passwordMessage.set('नुकताच सेट केलेला पासवर्ड क्लिपबोर्डवर प्रतिलिपी केला.');
    } catch {
      this.passwordMessage.set('पासवर्ड प्रतिलिपी करता आला नाही. ब्राउझरची क्लिपबोर्ड परवानगी तपासा.');
    }
  }

  clearRecentlySetPassword(): void {
    this.recentlySetPassword.set('');
    this.showRecentlySetPassword.set(false);
    this.passwordMessage.set('पासवर्ड सारांश हटवला.');
  }

  private setAvailableTenants(tenants: TenantSummary[]): void {
    this.tenants.set(tenants);
    const savedSlug = this.profile().tenantSlug;
    const initialSlug =
      tenants.length === 1
        ? tenants[0].slug
        : tenants.some((tenant) => tenant.slug === savedSlug)
          ? savedSlug
          : tenants[0]?.slug;
    if (initialSlug) {
      this.loadTenant(initialSlug);
      return;
    }

    this.selectedSlug.set('');
    this.config.set(null);
    this.profile.update((profile) => ({ ...profile, tenantSlug: '' }));
    this.statusMessage.set('तुमच्यासाठी कोणतीही सक्रिय ग्रामपंचायत उपलब्ध नाही.');
  }

  private async saveProfilePhoto(userId: string, file: File): Promise<string> {
    const extension = file.type === 'image/jpeg' ? 'jpg' : 'png';
    const storagePath = `user_profiles/${userId}/avatar.${extension}`;
    const storage = this.supabase.client.storage.from('avatars');
    const { error: uploadError } = await storage.upload(storagePath, file, {
      cacheControl: '0',
      contentType: file.type,
      upsert: true,
    });
    if (uploadError) {
      throw new Error(`फोटो अपलोड करता आला नाही. avatars bucket/RLS तपासा: ${uploadError.message}`);
    }

    const { data } = storage.getPublicUrl(storagePath);
    if (!data.publicUrl) {
      throw new Error('अपलोड झालेल्या फोटोसाठी सार्वजनिक URL मिळाला नाही.');
    }

    const { data: updatedProfile, error: profileError } = await this.supabase.client
      .from('user_profiles')
      .update({ avatar_url: data.publicUrl })
      .eq('id', userId)
      .select('avatar_url')
      .maybeSingle();
    if (profileError) {
      throw new Error(`फोटो URL user_profiles मध्ये जतन करता आला नाही: ${profileError.message}`);
    }
    if (!updatedProfile?.avatar_url) {
      throw new Error('वापरकर्ता प्रोफाईलमध्ये फोटो URL जतन झाला नाही.');
    }

    return updatedProfile.avatar_url;
  }

  private releasePhotoPreview(): void {
    if (this.photoPreviewObjectUrl) {
      this.browserWindow?.URL.revokeObjectURL(this.photoPreviewObjectUrl);
      this.photoPreviewObjectUrl = '';
    }
    this.photoPreviewUrl.set('');
  }

  private readProfile(): void {
    const raw = this.browserWindow?.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      return;
    }

    try {
      const value: unknown = JSON.parse(raw);
      if (
        typeof value === 'object' &&
        value !== null &&
        'name' in value &&
        typeof value.name === 'string' &&
        'role' in value &&
        (value.role === 'ग्रामपंचायत अधिकारी' || value.role === 'ऑपरेटर') &&
        'photo' in value &&
        typeof value.photo === 'string' &&
        'tenantSlug' in value &&
        typeof value.tenantSlug === 'string'
      ) {
        this.profile.set({
          name: value.name,
          role: value.role,
          photo: value.photo.startsWith('data:image/') ? '' : value.photo,
          tenantSlug: value.tenantSlug,
        });
      }
    } catch {
      this.browserWindow?.localStorage.removeItem(PROFILE_STORAGE_KEY);
    }
  }
}
