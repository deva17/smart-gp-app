import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

const SELECTED_TENANT_KEY = 'smartgpo.selected-tenant';

@Injectable({ providedIn: 'root' })
export class MobileTenantPreferenceService {
  async getSelectedTenant(): Promise<string | null> {
    const { value } = await Preferences.get({ key: SELECTED_TENANT_KEY });
    return value;
  }

  async saveSelectedTenant(tenantSlug: string): Promise<void> {
    await Preferences.set({ key: SELECTED_TENANT_KEY, value: tenantSlug });
  }
}
