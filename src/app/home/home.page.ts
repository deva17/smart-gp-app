import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import type { OnInit } from '@angular/core';
import { IonContent, IonIcon, IonBadge, IonHeader, IonToolbar, IonTitle, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  personCircleOutline,
  notificationsOutline,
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
import { TenantContentService } from '../services/tenant-content.service';
import { DashboardItemCardComponent, SectionHeadingComponent, SummaryCardComponent } from '../shared';

@Component({
  selector: 'app-citizen-dashboard',
  standalone: true,
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [
    IonContent,
    IonIcon,
    IonBadge,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonSpinner,
    DashboardItemCardComponent,
    SectionHeadingComponent,
    SummaryCardComponent,
  ],
})
export class CitizenDashboardPage implements OnInit {
  private readonly tenantContent = inject(TenantContentService);

  @Input() tenantSlug = '';
  @Input() allowTenantSwitch = false;
  @Output() tenantSwitch = new EventEmitter<void>();

  config: TenantSiteConfig | null = null;
  loading = true;
  loadError = '';

  constructor() {
    addIcons({
      personCircleOutline,
      notificationsOutline,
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

  ngOnInit(): void {
    this.tenantContent.getTenantConfig(this.tenantSlug).subscribe({
      next: (config) => {
        this.config = config;
        this.loading = false;
      },
      error: () => {
        this.loadError = 'Unable to load this Panchayat website right now.';
        this.loading = false;
      },
    });
  }
}
