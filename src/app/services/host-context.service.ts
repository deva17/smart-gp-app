import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';

import type { HostContext } from '../models/tenant-site-config';

const ROOT_DOMAIN = 'smartgpo.in';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);
const TENANT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function resolveHostContext(hostname: string, search = '', isNativePlatform = false): HostContext {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (isNativePlatform) {
    return { mode: 'mobile' };
  }

  if (host === ROOT_DOMAIN || host === `www.${ROOT_DOMAIN}`) {
    return { mode: 'admin' };
  }

  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  if (LOCAL_HOSTS.has(host)) {
    if (params.get('view') === 'mobile') {
      return { mode: 'mobile' };
    }

    if (params.get('view') === 'admin') {
      return { mode: 'admin' };
    }

    const tenantSlug = params.get('tenant') || 'ghatboriko';
    return TENANT_SLUG_PATTERN.test(tenantSlug)
      ? { mode: 'tenant', tenantSlug }
      : { mode: 'unrecognized', hostname: host };
  }

  const suffix = `.${ROOT_DOMAIN}`;
  if (host.endsWith(suffix)) {
    const slug = host.slice(0, -suffix.length);
    if (slug && !slug.includes('.') && slug !== 'www' && TENANT_SLUG_PATTERN.test(slug)) {
      return { mode: 'tenant', tenantSlug: slug };
    }
  }

  return { mode: 'unrecognized', hostname: host };
}

@Injectable({ providedIn: 'root' })
export class HostContextService {
  readonly context: HostContext;

  constructor() {
    const browserWindow = inject(DOCUMENT).defaultView;
    this.context = resolveHostContext(
      browserWindow?.location.hostname ?? 'localhost',
      browserWindow?.location.search ?? '',
      Capacitor.isNativePlatform(),
    );
  }
}
