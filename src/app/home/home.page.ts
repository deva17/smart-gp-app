import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import type { OnInit } from '@angular/core';
import { IonContent, IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  personCircleOutline,
  megaphoneOutline,
  homeOutline,
  documentTextOutline,
  peopleOutline,
  newspaperOutline,
  chatbubbleEllipsesOutline,
  callOutline,
  gridOutline,
  settingsOutline,
  arrowForwardOutline,
  locationOutline,
  calendarOutline,
  walletOutline,
  searchOutline,
  pulseOutline,
  timeOutline,
} from 'ionicons/icons';

import type { TenantSiteConfig } from '../models/tenant-site-config';
import { LanguageService } from '../services/language.service';
import { TenantContentService } from '../services/tenant-content.service';
import {
  DashboardItemCardComponent,
  LanguageSelectorComponent,
  SectionHeadingComponent,
  SummaryCardComponent,
  TenantBannerCarouselComponent,
} from '../shared';

@Component({
  selector: 'app-citizen-dashboard',
  standalone: true,
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [
    IonContent,
    IonIcon,
    IonSpinner,
    DashboardItemCardComponent,
    LanguageSelectorComponent,
    SectionHeadingComponent,
    SummaryCardComponent,
    TenantBannerCarouselComponent,
  ],
})
export class CitizenDashboardPage implements OnInit {
  private readonly tenantContent = inject(TenantContentService);
  readonly language = inject(LanguageService);

  @Input() tenantSlug = '';
  @Input() allowTenantSwitch = false;
  @Output() tenantSwitch = new EventEmitter<void>();

  config: TenantSiteConfig | null = null;
  loading = true;
  loadError = false;
  menuOpen = false;

  constructor() {
    addIcons({
      personCircleOutline,
      megaphoneOutline,
      homeOutline,
      documentTextOutline,
      peopleOutline,
      newspaperOutline,
      chatbubbleEllipsesOutline,
      callOutline,
      gridOutline,
      settingsOutline,
      arrowForwardOutline,
      locationOutline,
      calendarOutline,
      walletOutline,
      searchOutline,
      pulseOutline,
      timeOutline,
    });
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  closeMenu(): void {
    this.menuOpen = false;
  }

  ngOnInit(): void {
    this.tenantContent.getTenantConfig(this.tenantSlug).subscribe({
      next: (config) => {
        this.config = config;
        this.loading = false;
      },
      error: () => {
        this.loadError = true;
        this.loading = false;
      },
    });
  }
}
