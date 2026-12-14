import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { Session, User } from '@supabase/supabase-js';

import type { TenantOperatorAssignment, UserProfile } from '../models/tenant-site-config';
import { SupabaseService } from '../services/supabase.service';

import { GpStoreService } from './gp-store.service';

export interface LogoutResult {
  hasUnsynced: boolean;
  count: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly gpStore = inject(GpStoreService);
  private readonly router = inject(Router);
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  private readonly sessionRestoration: Promise<void>;

  readonly initialized = signal(false);
  readonly isAuthenticated = signal(false);
  readonly session = signal<Session | null>(null);
  readonly user = computed<User | null>(() => this.session()?.user ?? null);
  readonly profile = signal<UserProfile | null>(null);
  readonly assignments = signal<TenantOperatorAssignment[]>([]);
  readonly activeOperator = computed(() => {
    const user = this.user();
    if (!user) return null;

    return {
      id: user.id,
      email: user.email ?? '',
      name: this.profile()?.full_name?.trim() || user.email || 'ऑपरेटर',
    };
  });
  readonly activeGpSession = computed(() => this.gpStore.scope());

  readonly isSuperAdmin = computed(
    () => this.profile()?.global_role === 'super_admin' && this.profile()?.is_active === true,
  );

  readonly assignedTenants = computed(() =>
    this.assignments()
      .filter((a) => a.is_active && a.tenant)
      .map((a) => a.tenant),
  );

  constructor() {
    this.sessionRestoration = this.restoreSession();
    this.supabase.auth.onAuthStateChange((_event, session) => {
      this.session.set(session);
      this.isAuthenticated.set(Boolean(session?.user));
      if (session?.user) {
        void this.loadAccessContext(session.user.id);
      } else {
        this.profile.set(null);
        this.assignments.set([]);
      }
    });
  }

  private async restoreSession(): Promise<void> {
    try {
      const { data } = await this.supabase.auth.getSession();
      this.session.set(data.session);
      this.isAuthenticated.set(Boolean(data.session?.user));
      if (data.session?.user) {
        await this.loadAccessContext(data.session.user.id);
      }
    } finally {
      this.initialized.set(true);
    }
  }

  private async loadAccessContext(userId: string): Promise<void> {
    const [{ data: profileData }, { data: operatorData }] = await Promise.all([
      this.supabase
        .from('user_profiles')
        .select('id, email, full_name, mobile_number, global_role, is_active')
        .eq('id', userId)
        .maybeSingle(),
      this.supabase
        .from('tenant_operators')
        .select('id, tenant_id, role, allowed_modules, is_active, tenant:tenants(id, slug, domain, name, village_name)')
        .eq('user_id', userId)
        .eq('is_active', true),
    ]);

    if (this.user()?.id !== userId) {
      return;
    }

    this.profile.set((profileData as UserProfile | null) ?? null);
    this.assignments.set((operatorData as unknown as TenantOperatorAssignment[]) ?? []);
  }

  async signIn(email: string, password: string): Promise<void> {
    const { data, error } = await this.supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw error;
    }
    this.session.set(data.session);
    this.isAuthenticated.set(Boolean(data.session?.user));
    if (data.user) {
      await this.loadAccessContext(data.user.id);
    }
  }

  async signInWithPhone(phone: string, password: string): Promise<void> {
    const { data, error } = await this.supabase.auth.signInWithPassword({
      phone: phone.trim(),
      password,
    });
    if (error) {
      throw error;
    }
    this.session.set(data.session);
    this.isAuthenticated.set(Boolean(data.session?.user));
    if (data.user) {
      await this.loadAccessContext(data.user.id);
    }
  }

  async logout(force = false): Promise<LogoutResult> {
    await this.sessionRestoration;
    if (!force) {
      const count = await this.gpStore.pendingSyncCount();
      if (count > 0) {
        return { hasUnsynced: true, count };
      }
    }

    const { error } = await this.supabase.auth.signOut({ scope: 'local' });
    if (error) {
      throw error;
    }

    this.resetSessionState();
    this.browserWindow?.sessionStorage.removeItem('selectedRole');
    await this.gpStore.setScope(null);

    const navigated = await this.router.navigateByUrl('/login', { replaceUrl: true });
    if (!navigated) {
      throw new Error('लॉगिन पृष्ठ उघडता आले नाही.');
    }

    return { hasUnsynced: false, count: 0 };
  }

  private resetSessionState(): void {
    this.session.set(null);
    this.isAuthenticated.set(false);
    this.profile.set(null);
    this.assignments.set([]);
  }
}
