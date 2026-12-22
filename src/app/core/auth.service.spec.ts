import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { Session } from '@supabase/supabase-js';

import { SupabaseService } from '../services/supabase.service';

import { AuthService } from './auth.service';
import { GpStoreService } from './gp-store.service';

describe('AuthService', () => {
  let service: AuthService;
  let pendingSyncCount: ReturnType<typeof vi.fn>;
  let setScope: ReturnType<typeof vi.fn>;
  let signOut: ReturnType<typeof vi.fn>;
  let navigateByUrl: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    pendingSyncCount = vi.fn().mockResolvedValue(0);
    setScope = vi.fn().mockResolvedValue(undefined);
    signOut = vi.fn().mockResolvedValue({ error: null });
    navigateByUrl = vi.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: GpStoreService, useValue: { pendingSyncCount, setScope, scope: signal(null) } },
        {
          provide: SupabaseService,
          useValue: {
            client: {
              auth: {
                getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
                onAuthStateChange: vi.fn(),
                signOut,
              },
            },
          },
        },
        { provide: Router, useValue: { navigateByUrl } },
      ],
    });

    service = TestBed.inject(AuthService);
  });

  it('uses the trusted tenant assignment as the cashbook role', () => {
    service.session.set(createSession('officer'));
    service.profile.set({
      id: 'operator-1',
      email: 'operator@example.com',
      full_name: 'Operator',
      mobile_number: null,
      avatar_url: null,
      global_role: 'operator',
      is_active: true,
    });
    service.assignments.set([
      {
        id: 'assignment-1',
        tenant_id: 'tenant-1',
        role: 'operator',
        cashbook_role: 'samanya_operator',
        allowed_modules: [],
        is_active: true,
        tenant: {
          id: 'tenant-1',
          slug: 'baudhnagar',
          domain: 'baudhnagar.smartgpo.in',
          name: { mr: 'गाव', hi: 'गाँव', en: 'Village' },
          village_name: { mr: 'गाव', hi: 'गाँव', en: 'Village' },
        },
      },
    ]);

    expect(service.cashbookRole()).toBe('samanya_operator');
    expect(service.hasTrustedCashbookRole()).toBe(true);
    expect(service.hasFullAdminAccess()).toBe(false);
  });

  it('does not authorize an officer role supplied only by editable user metadata', () => {
    service.session.set(createSession('officer'));
    service.profile.set({
      id: 'operator-1',
      email: 'operator@example.com',
      full_name: 'Operator',
      mobile_number: null,
      avatar_url: null,
      global_role: 'operator',
      is_active: true,
    });
    service.assignments.set([]);

    expect(service.cashbookRole()).toBe('officer');
    expect(service.hasTrustedCashbookRole()).toBe(false);
    expect(service.hasFullAdminAccess()).toBe(false);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('keeps the session active when unsynced records exist and logout is not forced', async () => {
    pendingSyncCount.mockResolvedValue(3);

    await expect(service.logout()).resolves.toEqual({ hasUnsynced: true, count: 3 });

    expect(signOut).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('allows forced logout even when unsynced records exist', async () => {
    await expect(service.logout(true)).resolves.toEqual({ hasUnsynced: false, count: 0 });

    expect(pendingSyncCount).not.toHaveBeenCalled();
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(navigateByUrl).toHaveBeenCalledWith('/login', { replaceUrl: true });
  });

  it('clears local session state and GP scope before navigating to login', async () => {
    service.isAuthenticated.set(true);
    service.profile.set({
      id: 'operator-1',
      email: 'operator@example.com',
      full_name: 'Operator',
      mobile_number: null,
      avatar_url: null,
      global_role: 'operator',
      is_active: true,
    });

    await expect(service.logout()).resolves.toEqual({ hasUnsynced: false, count: 0 });

    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(service.isAuthenticated()).toBe(false);
    expect(service.profile()).toBeNull();
    expect(setScope).toHaveBeenCalledWith(null);
    expect(navigateByUrl).toHaveBeenCalledWith('/login', { replaceUrl: true });
  });
});

function createSession(cashbookRole: string): Session {
  return {
    access_token: 'test-token',
    refresh_token: 'test-refresh-token',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: 'operator-1',
      app_metadata: {},
      user_metadata: { cashbook_role: cashbookRole },
      aud: 'authenticated',
      created_at: '2026-01-01T00:00:00.000Z',
    },
  };
}
