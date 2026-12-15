import { DOCUMENT } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MenuController } from '@ionic/angular';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../core/auth.service';
import { GpStoreService } from '../core/gp-store.service';
import { LogoutFlowService } from '../core/logout-flow.service';
import { TenDayCashbookService } from '../services/ten-day-cashbook.service';
import { TenantContentService } from '../services/tenant-content.service';

import { AdminShellPage } from './shell.page';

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
});

function createShell({
  close,
  matchMedia,
}: {
  close: ReturnType<typeof vi.fn>;
  matchMedia: ReturnType<typeof vi.fn>;
}): void {
  TestBed.configureTestingModule({
    providers: [
      { provide: DOCUMENT, useValue: { defaultView: { matchMedia } } },
      { provide: MenuController, useValue: { close } },
      {
        provide: GpStoreService,
        useValue: {
          scope: signal(null),
          syncState: signal('idle'),
          syncError: signal(null),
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
          hasFullAdminAccess: signal(false),
          hasTrustedCashbookRole: signal(false),
          accessError: signal(null),
        },
      },
    ],
  });
}
