import { Component, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonSpinner } from '@ionic/angular';

import { CitizenDashboardPage } from '../home/home.page';
import { LoginPage } from '../login/login.page';
import { MobileTenantPage } from '../mobile-tenant/mobile-tenant.page';
import { AuthService } from '../services/auth.service';
import { HostContextService } from '../services/host-context.service';
import { LanguageService } from '../services/language.service';

@Component({
  selector: 'app-host-landing-page',
  standalone: true,
  imports: [CitizenDashboardPage, LoginPage, MobileTenantPage, IonSpinner],
  templateUrl: './host-landing.page.html',
  styleUrls: ['./host-landing.page.scss'],
})
export class HostLandingPage {
  private readonly router = inject(Router);
  readonly context = inject(HostContextService).context;
  readonly auth = inject(AuthService);
  readonly language = inject(LanguageService);

  constructor() {
    effect(() => {
      if (this.context.mode !== 'admin' || !this.auth.initialized() || !this.auth.user()) {
        return;
      }

      const pathSegments = this.router.parseUrl(this.router.url).root.children['primary']?.segments ?? [];
      if (pathSegments.length === 0) {
        void this.router.navigateByUrl('/admin/dashboard', { replaceUrl: true });
      }
    });
  }
}
