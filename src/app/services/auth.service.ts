import { Injectable, computed, inject, signal } from '@angular/core';
import type { Session, User } from '@supabase/supabase-js';

import type { TenantOperatorAssignment, UserProfile } from '../models/tenant-site-config';

import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SupabaseService).client;

  readonly initialized = signal(false);
  readonly session = signal<Session | null>(null);
  readonly user = computed<User | null>(() => this.session()?.user ?? null);
  readonly profile = signal<UserProfile | null>(null);
  readonly assignments = signal<TenantOperatorAssignment[]>([]);

  readonly isSuperAdmin = computed(
    () => this.profile()?.global_role === 'super_admin' && this.profile()?.is_active === true,
  );

  readonly assignedTenants = computed(() =>
    this.assignments()
      .filter((a) => a.is_active && a.tenant)
      .map((a) => a.tenant),
  );

  constructor() {
    void this.restoreSession();
    this.supabase.auth.onAuthStateChange((_event, session) => {
      this.session.set(session);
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
        .select(
          'id, tenant_id, role, allowed_modules, is_active, tenant:tenants(id, slug, domain, name, village_name)',
        )
        .eq('user_id', userId)
        .eq('is_active', true),
    ]);

    this.profile.set((profileData as UserProfile | null) ?? null);
    this.assignments.set(((operatorData as unknown) as TenantOperatorAssignment[]) ?? []);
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
    if (data.user) {
      await this.loadAccessContext(data.user.id);
    }
  }

  async signOut(): Promise<void> {
    await this.supabase.auth.signOut();
    this.session.set(null);
    this.profile.set(null);
    this.assignments.set([]);
  }
}
