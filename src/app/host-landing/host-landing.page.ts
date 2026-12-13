import { Component, inject } from '@angular/core';
import { IonSpinner } from '@ionic/angular';

import { AdminPage } from '../admin/admin.page';
import { CitizenDashboardPage } from '../home/home.page';
import { LoginPage } from '../login/login.page';
import { MobileTenantPage } from '../mobile-tenant/mobile-tenant.page';
import { AuthService } from '../services/auth.service';
import { HostContextService } from '../services/host-context.service';
import { LanguageService } from '../services/language.service';

@Component({
  selector: 'app-host-landing-page',
  standalone: true,
  imports: [AdminPage, CitizenDashboardPage, LoginPage, MobileTenantPage, IonSpinner],
  templateUrl: './host-landing.page.html',
  styleUrls: ['./host-landing.page.scss'],
})
export class HostLandingPage {
  readonly context = inject(HostContextService).context;
  readonly auth = inject(AuthService);
  readonly language = inject(LanguageService);
}
