import { describe, expect, it } from 'vitest';

import { resolveHostContext } from './host-context.service';

describe('resolveHostContext', () => {
  it('selects the admin portal on the apex domain', () => {
    expect(resolveHostContext('smartgpo.in')).toEqual({ mode: 'admin' });
  });

  it('selects a Panchayat from its subdomain', () => {
    expect(resolveHostContext('ghatboriko.smartgpo.in')).toEqual({
      mode: 'tenant',
      tenantSlug: 'ghatboriko',
    });
  });

  it('supports choosing a tenant or admin preview on localhost', () => {
    expect(resolveHostContext('localhost', '?tenant=baudhnagar')).toEqual({
      mode: 'tenant',
      tenantSlug: 'baudhnagar',
    });
    expect(resolveHostContext('localhost', '?view=admin')).toEqual({ mode: 'admin' });
    expect(resolveHostContext('localhost', '?tenant=bad.slug')).toEqual({
      mode: 'unrecognized',
      hostname: 'localhost',
    });
  });

  it('uses the mobile app context on native platforms and local mobile previews', () => {
    expect(resolveHostContext('localhost', '', true)).toEqual({ mode: 'mobile' });
    expect(resolveHostContext('localhost', '?view=mobile')).toEqual({ mode: 'mobile' });
  });

  it('does not interpret unrelated or nested domains as Panchayat subdomains', () => {
    expect(resolveHostContext('example.com')).toEqual({
      mode: 'unrecognized',
      hostname: 'example.com',
    });
    expect(resolveHostContext('nested.ghatboriko.smartgpo.in').mode).toBe('unrecognized');
  });
});
