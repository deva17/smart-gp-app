import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import type { OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cameraOutline, logOutOutline, saveOutline, shieldCheckmarkOutline } from 'ionicons/icons';

import { GpStoreService } from '../core/gp-store.service';
import type { TenantSiteConfig } from '../models/tenant-site-config';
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
export class ProfilePage implements OnInit {
  private readonly document = inject(DOCUMENT);
  private readonly browserWindow = this.document.defaultView;
  private readonly tenantContent = inject(TenantContentService);
  private readonly store = inject(GpStoreService);
  private readonly supabase = inject(SupabaseService);
  private readonly router = inject(Router);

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
  readonly statusMessage = signal('');
  readonly passwordMessage = signal('');

  newPassword = '';
  confirmPassword = '';

  constructor() {
    addIcons({ cameraOutline, logOutOutline, saveOutline, shieldCheckmarkOutline });
  }

  ngOnInit(): void {
    this.readProfile();
    this.tenantContent.listTenants().subscribe({
      next: (tenants) => {
        this.tenants.set(tenants);
        const savedSlug = this.profile().tenantSlug;
        const initialSlug = tenants.some((tenant) => tenant.slug === savedSlug) ? savedSlug : tenants[0]?.slug;
        if (initialSlug) {
          this.loadTenant(initialSlug);
        }
      },
      error: () => this.statusMessage.set('ग्रामपंचायत माहिती लोड करता आली नाही.'),
    });
  }

  loadTenant(slug: string): void {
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
      this.browserWindow?.localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify({ ...profile, name: profile.name.trim() }),
      );
      this.statusMessage.set('प्रोफाईल या डिव्हाइसवर जतन झाले.');
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'प्रोफाईल जतन करता आले नाही.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async changePassword(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this.passwordMessage.set('');
    if (this.newPassword.length < 8) {
      this.passwordMessage.set('नवीन पासवर्ड किमान ८ अक्षरांचा असावा.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.passwordMessage.set('दोन्ही पासवर्ड जुळत नाहीत.');
      return;
    }

    try {
      const { error } = await this.supabase.client.auth.updateUser({ password: this.newPassword });
      if (error) {
        this.passwordMessage.set(`पासवर्ड बदलता आला नाही: ${error.message}`);
        return;
      }

      this.newPassword = '';
      this.confirmPassword = '';
      this.passwordMessage.set('पासवर्ड बदलला.');
    } catch (error) {
      this.passwordMessage.set(
        error instanceof Error ? `पासवर्ड बदलता आला नाही: ${error.message}` : 'पासवर्ड बदलताना त्रुटी आली.',
      );
    }
  }

  async logout(): Promise<void> {
    try {
      const { error } = await this.supabase.client.auth.signOut();
      if (error) {
        this.statusMessage.set(`साइन आउट करता आले नाही: ${error.message}`);
        return;
      }

      await this.router.navigateByUrl('/login', { replaceUrl: true });
    } catch (error) {
      this.statusMessage.set(
        error instanceof Error ? `साइन आउट करता आले नाही: ${error.message}` : 'साइन आउट करताना त्रुटी आली.',
      );
    }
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
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/') || file.size > 1024 * 1024) {
      this.statusMessage.set('१ MB पेक्षा कमी आकाराचा फोटो निवडा.');
      return;
    }

    try {
      const photo = await this.readFile(file);
      this.profile.update((profile) => ({ ...profile, photo }));
      this.statusMessage.set('फोटो निवडला. प्रोफाईल जतन करा.');
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'फोटो वाचता आला नाही.');
    }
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
          photo: value.photo,
          tenantSlug: value.tenantSlug,
        });
      }
    } catch {
      this.browserWindow?.localStorage.removeItem(PROFILE_STORAGE_KEY);
    }
  }

  private readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error('फोटो वाचता आला नाही.'));
      reader.readAsDataURL(file);
    });
  }
}
