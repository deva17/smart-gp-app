import { DOCUMENT } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { MenuController } from '@ionic/angular';
import { of, Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../core/auth.service';
import { GpStoreService } from '../core/gp-store.service';
import { LogoutFlowService } from '../core/logout-flow.service';
import { TenDayCashbookService } from '../services/ten-day-cashbook.service';
import { TenantContentService } from '../services/tenant-content.service';

import { AdminShellPage } from './shell.page';
import { UnderDevelopmentDialogService } from './under-development-dialog.service';

describe('AdminShellPage menu', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('closes the drawer after selection on mobile', () => {
    const close = vi.fn().mockResolvedValue(true);
    const matchMedia = vi.fn().mockReturnValue({ matches: true });
    createShell({ close, matchMedia });

    const page = TestBed.runInInjectionContext(() => new AdminShellPage());
    page.closeMenuOnMobile();

    expect(close).toHaveBeenCalledWith('admin-menu');
  });

  it('keeps the split-pane sidebar open on desktop', () => {
    const close = vi.fn().mockResolvedValue(true);
    const matchMedia = vi.fn().mockReturnValue({ matches: false });
    createShell({ close, matchMedia });

    const page = TestBed.runInInjectionContext(() => new AdminShellPage());
    page.closeMenuOnMobile();

    expect(close).not.toHaveBeenCalled();
  });

  it('keeps Website Management as the landing item and lets operators open other modules', () => {
    const close = vi.fn().mockResolvedValue(true);
    const matchMedia = vi.fn().mockReturnValue({ matches: false });
    const { navigationEnd, router, showUnderDevelopment } = createShell({ close, matchMedia });

    const page = TestBed.runInInjectionContext(() => new AdminShellPage());
    const websiteItem = page.navItems().find((item) => item.path === '/admin/website');
    const upcomingItems = page.navItems().filter((item) => item.inDevelopment);

    expect(websiteItem?.featured).toBe(true);
    expect(upcomingItems).toHaveLength(11);
    expect(page.navItems().some((item) => item.path === '/admin/profile')).toBe(true);
    expect(page.mobileTabs().map((item) => item.path)).toEqual(['/admin/website', '/admin/profile']);

    navigationEnd.next(new NavigationEnd(1, '/admin/dashboard', '/admin/dashboard'));

    expect(showUnderDevelopment).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('places active Namuna and MSPR links directly after Website Management', () => {
    const close = vi.fn().mockResolvedValue(true);
    const matchMedia = vi.fn().mockReturnValue({ matches: false });
    createShell({ close, matchMedia });
    const page = TestBed.runInInjectionContext(() => new AdminShellPage());
    const paths = page.navItems().map((item) => item.path);
    const websiteIndex = paths.indexOf('/admin/website');
    const namuna = page.navItems()[websiteIndex + 1];
    const mspr = page.navItems()[websiteIndex + 2];

    expect(namuna).toMatchObject({
      labelKey: 'namunaRecords',
      path: '/admin/namuna-records',
      icon: 'folder-open-outline',
      featured: true,
    });
    expect(mspr).toMatchObject({
      labelKey: 'msprCampaign',
      path: '/admin/mspr',
      icon: 'trophy-outline',
      featured: true,
    });
  });

  it('navigates to Website Management only when the popup primary action is selected', async () => {
    const close = vi.fn().mockResolvedValue(true);
    const matchMedia = vi.fn().mockReturnValue({ matches: false });
    const { navigationEnd, router, showUnderDevelopment } = createShell({ close, matchMedia });

    TestBed.runInInjectionContext(() => new AdminShellPage());
    showUnderDevelopment.mockResolvedValue(true);
    navigationEnd.next(new NavigationEnd(1, '/admin/cashbook', '/admin/cashbook'));

    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/website'));
  });

  it('never exposes a raw PostgREST missing-column error in the sync banner', () => {
    const close = vi.fn().mockResolvedValue(true);
    const matchMedia = vi.fn().mockReturnValue({ matches: false });
    const { syncError } = createShell({ close, matchMedia });

    syncError.set('column gp_store_records.normalized_property_number does not exist (42703)');
    const page = TestBed.runInInjectionContext(() => new AdminShellPage());

    expect(page.syncDescription()).toBe('डेटाबेसची रचना अद्ययावत आवश्यक आहे. कृपया प्रशासनाशी संपर्क साधा.');
    expect(page.syncDescription()).not.toContain('42703');
    expect(page.syncDescription()).not.toContain('normalized_property_number');
  });
});

function createShell({
  close,
  matchMedia,
}: {
  close: ReturnType<typeof vi.fn>;
  matchMedia: ReturnType<typeof vi.fn>;
}): {
  showUnderDevelopment: ReturnType<typeof vi.fn>;
  router: { url: string; navigateByUrl: ReturnType<typeof vi.fn>; events: Subject<NavigationEnd> };
  navigationEnd: Subject<NavigationEnd>;
  syncError: ReturnType<typeof signal<string | null>>;
} {
  const showUnderDevelopment = vi.fn().mockResolvedValue(false);
  const navigationEnd = new Subject<NavigationEnd>();
  const syncError = signal<string | null>(null);
  const router = {
    url: '/admin/dashboard',
    navigateByUrl: vi.fn().mockResolvedValue(true),
    events: navigationEnd,
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: DOCUMENT, useValue: { defaultView: { matchMedia } } },
      { provide: MenuController, useValue: { close } },
      { provide: Router, useValue: router },
      {
        provide: UnderDevelopmentDialogService,
        useValue: { show: showUnderDevelopment, isOpen: signal(false), dismiss: vi.fn() },
      },
      {
        provide: GpStoreService,
        useValue: {
          scope: signal({ gram_panchayat_id: 'baudhnagar', subdomain: 'baudhnagar' }),
          syncState: signal('error'),
          syncError,
          pendingCount: signal(0),
          setScope: vi.fn(),
          syncNow: vi.fn(),
          refreshFromRemote: vi.fn(),
        },
      },
      { provide: TenDayCashbookService, useValue: { load: vi.fn() } },
      { provide: TenantContentService, useValue: { listTenants: () => of([]) } },
      { provide: LogoutFlowService, useValue: { requestLogout: vi.fn() } },
      {
        provide: AuthService,
        useValue: {
          activeOperator: signal(null),
          activeGpSession: signal(null),
          assignedTenants: signal([]),
          isSuperAdmin: signal(false),
          hasFullAdminAccess: signal(true),
          hasTrustedCashbookRole: signal(false),
          accessError: signal(null),
        },
      },
    ],
  });
  return { showUnderDevelopment, router, navigationEnd, syncError };
}
