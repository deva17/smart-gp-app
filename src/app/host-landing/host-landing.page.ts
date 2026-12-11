import { Component, inject } from '@angular/core';

import { AdminPage } from '../admin/admin.page';
import { CitizenDashboardPage } from '../home/home.page';
import { MobileTenantPage } from '../mobile-tenant/mobile-tenant.page';
import { HostContextService } from '../services/host-context.service';
import { LanguageService } from '../services/language.service';

@Component({
  selector: 'app-host-landing-page',
  standalone: true,
  imports: [AdminPage, CitizenDashboardPage, MobileTenantPage],
  templateUrl: './host-landing.page.html',
  styleUrls: ['./host-landing.page.scss'],
})
export class HostLandingPage {
  readonly context = inject(HostContextService).context;
  readonly language = inject(LanguageService);
}
