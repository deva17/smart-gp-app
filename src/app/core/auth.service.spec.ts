import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { SupabaseService } from '../services/supabase.service';

import { AuthService } from './auth.service';
import { GpStoreService } from './gp-store.service';

describe('AuthService logout', () => {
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
        { provide: GpStoreService, useValue: { pendingSyncCount, setScope } },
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
