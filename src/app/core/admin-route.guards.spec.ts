import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import { AuthService } from '../services/auth.service';
import { HostContextService } from '../services/host-context.service';

import { adminAuthGuard, adminLoginGuard } from './admin-route.guards';

describe('admin route guards', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/admin/dashboard' } as RouterStateSnapshot;

  function configure(hostMode: string, authenticated: boolean, initialized = true, fullAdmin = true) {
    const auth = {
      initialized: signal(initialized),
      isAuthenticated: signal(authenticated),
      hasFullAdminAccess: signal(fullAdmin),
    };
    const router = {
      createUrlTree: vi.fn((commands: string[]) => ({ commands })),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: HostContextService, useValue: { context: { mode: hostMode } } },
        { provide: Router, useValue: router },
      ],
    });

    return { auth, router };
  }

  it('waits for session restoration and allows an authenticated admin refresh', async () => {
    const { auth } = configure('admin', true, false);
    const result = TestBed.runInInjectionContext(() => adminAuthGuard(route, state));

    auth.initialized.set(true);

    await expect(result).resolves.toBe(true);
  });

  it('redirects an unauthenticated admin route to login', async () => {
    const { router } = configure('admin', false);

    await expect(TestBed.runInInjectionContext(() => adminAuthGuard(route, state))).resolves.toEqual({
      commands: ['/login'],
    });
    expect(router.createUrlTree).toHaveBeenCalledWith(['/login']);
  });

  it('keeps tenant subdomains public and redirects admin paths to their landing page', async () => {
    const { router } = configure('tenant', false);

    await expect(TestBed.runInInjectionContext(() => adminAuthGuard(route, state))).resolves.toEqual({
      commands: ['/'],
    });
    expect(router.createUrlTree).toHaveBeenCalledWith(['/']);
  });

  it('redirects tenant login URLs to the public tenant landing page', async () => {
    const { router } = configure('tenant', false);

    await expect(TestBed.runInInjectionContext(() => adminLoginGuard(route, state))).resolves.toEqual({
      commands: ['/'],
    });
    expect(router.createUrlTree).toHaveBeenCalledWith(['/']);
  });

  it('redirects an authenticated admin to Website Management from login', async () => {
    configure('admin', true);

    await expect(TestBed.runInInjectionContext(() => adminLoginGuard(route, state))).resolves.toEqual({
      commands: ['/admin/website'],
    });
  });

  it('allows authenticated operators to load Profile and Website Management', async () => {
    configure('admin', true, true, false);

    await expect(
      TestBed.runInInjectionContext(() => adminAuthGuard(route, { url: '/admin/profile' } as RouterStateSnapshot)),
    ).resolves.toBe(true);
    await expect(
      TestBed.runInInjectionContext(() => adminAuthGuard(route, { url: '/admin/website' } as RouterStateSnapshot)),
    ).resolves.toBe(true);
  });

  it('does not redirect authenticated requests for under-development module routes', async () => {
    configure('admin', true, true, false);
    const modulePaths = [
      '/admin/dashboard',
      '/admin/cashbook',
      '/admin/namuna-8',
      '/admin/funds',
      '/admin/tour-reports',
      '/admin/annual-reports',
      '/admin/schedule',
      '/admin/resolutions',
      '/admin/percentage-reports',
      '/admin/finance-commission',
      '/admin/notifications',
    ];

    for (const url of modulePaths) {
      await expect(
        TestBed.runInInjectionContext(() => adminAuthGuard(route, { url } as RouterStateSnapshot)),
      ).resolves.toBe(true);
    }
  });

  it('redirects authenticated operators from login to Website Management', async () => {
    configure('admin', true, true, false);

    await expect(TestBed.runInInjectionContext(() => adminLoginGuard(route, state))).resolves.toEqual({
      commands: ['/admin/website'],
    });
  });
});
