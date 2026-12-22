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

export type CashbookRole = 'officer' | 'samanya_operator' | 'pani_operator';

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
  readonly accessError = signal<string | null>(null);
  readonly metadataCashbookRole = computed(() => {
    const role = this.user()?.user_metadata?.['cashbook_role'];
    return role === 'officer' || role === 'samanya_operator' || role === 'pani_operator' ? role : null;
  });
  readonly activeTenantAssignment = computed(() => {
    if (this.profile()?.is_active !== true) {
      return null;
    }
    const scope = this.gpStore.scope();
    const activeAssignments = this.assignments().filter((assignment) => assignment.is_active && assignment.tenant);
    if (scope) {
      return activeAssignments.find((assignment) => assignment.tenant.slug === scope.subdomain) ?? null;
    }

    return activeAssignments.length === 1 ? activeAssignments[0] : null;
  });
  readonly assignedCashbookRole = computed<CashbookRole | null>(() => {
    if (this.isSuperAdmin()) {
      return 'officer';
    }

    const assignment = this.activeTenantAssignment();
    if (!assignment) {
      return null;
    }
    if (assignment.role === 'tenant_admin') {
      return 'officer';
    }

    return assignment.cashbook_role;
  });
  readonly cashbookRole = computed(() => this.assignedCashbookRole() ?? this.metadataCashbookRole());
  readonly hasTrustedCashbookRole = computed(() => this.isSuperAdmin() || this.assignedCashbookRole() !== null);
  readonly hasFullAdminAccess = computed(
    () => this.isSuperAdmin() || (this.hasTrustedCashbookRole() && this.assignedCashbookRole() === 'officer'),
  );
  readonly usesTenDayCashbook = computed(() => !this.hasFullAdminAccess());
  readonly activeOperator = computed(() => {
    const user = this.user();
    if (!user) return null;

    return {
      id: user.id,
      email: user.email ?? '',
      name: this.profile()?.full_name?.trim() || user.email || 'ऑपरेटर',
      avatarUrl: this.profile()?.avatar_url ?? '',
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
        void this.loadAccessContext(session.user.id).catch((error: unknown) => {
          this.accessError.set(this.errorMessage(error));
        });
      } else {
        this.profile.set(null);
        this.assignments.set([]);
        this.accessError.set(null);
      }
    });
  }

  private async restoreSession(): Promise<void> {
    try {
      const { data } = await this.supabase.auth.getSession();
      this.session.set(data.session);
      this.isAuthenticated.set(Boolean(data.session?.user));
      if (data.session?.user) {
        try {
          await this.loadAccessContext(data.session.user.id);
        } catch (error) {
          this.accessError.set(this.errorMessage(error));
        }
      }
    } catch (error) {
      this.accessError.set(this.errorMessage(error));
    } finally {
      this.initialized.set(true);
    }
  }

  private async loadAccessContext(userId: string): Promise<void> {
    const [profileResult, operatorResult] = await Promise.all([
      this.supabase
        .from('user_profiles')
        .select('id, email, full_name, mobile_number, avatar_url, global_role, is_active')
        .eq('id', userId)
        .maybeSingle(),
      this.supabase
        .from('tenant_operators')
        .select(
          'id, tenant_id, role, cashbook_role, allowed_modules, is_active, tenant:tenants(id, slug, domain, name, village_name)',
        )
        .eq('user_id', userId)
        .eq('is_active', true),
    ]);

    if (profileResult.error) {
      throw new Error(this.formatSupabaseError(profileResult.error));
    }
    if (operatorResult.error) {
      throw new Error(this.formatSupabaseError(operatorResult.error));
    }

    if (this.user()?.id !== userId) {
      return;
    }

    this.profile.set((profileResult.data as UserProfile | null) ?? null);
    this.assignments.set((operatorResult.data as unknown as TenantOperatorAssignment[]) ?? []);
    this.accessError.set(null);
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
    this.accessError.set(null);
  }

  private formatSupabaseError(error: { message: string; details?: string; hint?: string; code?: string }): string {
    return [error.message, error.details, error.hint, error.code ? `(${error.code})` : undefined]
      .filter(Boolean)
      .join(' · ');
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'वापरकर्ता प्रवेश माहिती वाचता आली नाही.';
  }
}
