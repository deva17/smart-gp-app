import { DOCUMENT } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GpStoreService } from '../core/gp-store.service';
import { LogoutFlowService } from '../core/logout-flow.service';
import type { TenantOperatorAssignment } from '../models/tenant-site-config';
import { AuthService } from '../services/auth.service';
import { SupabaseService } from '../services/supabase.service';
import { TenantContentService } from '../services/tenant-content.service';
import type { TenantSummary } from '../services/tenant-content.service';

import { ProfilePage } from './profile.page';

type TestTenantSummary = TenantSummary & { id: string; domain: string };

describe('ProfilePage tenant access', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('limits non-super-admins to active assignment tenant IDs', () => {
    const assigned = createTenant('assigned-tenant');
    const inactiveAssignmentTenant = createTenant('inactive-tenant');
    const mismatchedJoinTenant = createTenant('other-tenant');
    const setup = createProfilePage({
      isSuperAdmin: false,
      assignments: [
        createAssignment(assigned.id, assigned),
        createAssignment(inactiveAssignmentTenant.id, inactiveAssignmentTenant, false),
        createAssignment('expected-tenant-id', mismatchedJoinTenant),
      ],
      allTenants: [assigned, inactiveAssignmentTenant, mismatchedJoinTenant],
    });

    setup.page.ngOnInit();

    expect(setup.page.tenants().map((tenant) => tenant.id)).toEqual([assigned.id]);
    expect(setup.listTenants).not.toHaveBeenCalled();
  });

  it('does not fall back to all tenants when a non-super-admin has no assignments', () => {
    const setup = createProfilePage({
      isSuperAdmin: false,
      assignments: [],
      allTenants: [createTenant('unassigned-tenant')],
    });

    setup.page.ngOnInit();

    expect(setup.page.tenants()).toEqual([]);
    expect(setup.listTenants).not.toHaveBeenCalled();
  });

  it('loads all active tenant options only for super-admins', () => {
    const tenants = [createTenant('tenant-one'), createTenant('tenant-two')];
    const setup = createProfilePage({
      isSuperAdmin: true,
      assignments: [],
      allTenants: tenants,
    });

    setup.page.ngOnInit();

    expect(setup.listTenants).toHaveBeenCalledOnce();
    expect(setup.page.tenants().map((tenant) => tenant.id)).toEqual(tenants.map((tenant) => tenant.id));
  });
});

function createProfilePage({
  isSuperAdmin,
  assignments,
  allTenants,
}: {
  isSuperAdmin: boolean;
  assignments: TenantOperatorAssignment[];
  allTenants: TenantSummary[];
}): { page: ProfilePage; listTenants: ReturnType<typeof vi.fn> } {
  const listTenants = vi.fn().mockReturnValue(of(allTenants));
  const auth = {
    profile: signal(null),
    isSuperAdmin: vi.fn().mockReturnValue(isSuperAdmin),
    assignments: signal(assignments),
  };
  TestBed.configureTestingModule({
    providers: [
      {
        provide: DOCUMENT,
        useValue: {
          defaultView: {
            localStorage: { getItem: vi.fn().mockReturnValue(null) },
          },
        },
      },
      { provide: AuthService, useValue: auth },
      { provide: TenantContentService, useValue: { listTenants, getTenantConfig: vi.fn().mockReturnValue(of(null)) } },
      { provide: GpStoreService, useValue: { setScope: vi.fn().mockResolvedValue(undefined) } },
      { provide: SupabaseService, useValue: { client: {} } },
      { provide: LogoutFlowService, useValue: { requestLogout: vi.fn() } },
    ],
  });

  const page = TestBed.runInInjectionContext(() => new ProfilePage());
  return { page, listTenants };
}

function createTenant(id: string): TestTenantSummary {
  return {
    id,
    slug: id,
    domain: `${id}.smartgpo.in`,
    name: { mr: id, hi: id, en: id },
    villageName: { mr: id, hi: id, en: id },
  };
}

function createAssignment(tenantId: string, tenant: TestTenantSummary, isActive = true): TenantOperatorAssignment {
  return {
    id: `assignment-${tenantId}`,
    tenant_id: tenantId,
    role: 'operator',
    cashbook_role: null,
    allowed_modules: [],
    is_active: isActive,
    tenant: {
      id: tenant.id,
      slug: tenant.slug,
      domain: tenant.domain,
      name: tenant.name,
      village_name: tenant.villageName,
    },
  };
}
