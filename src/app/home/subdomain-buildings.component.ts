import { Component, Input, ViewChild, computed, inject, signal } from '@angular/core';
import type { ElementRef, OnChanges, SimpleChanges } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { businessOutline, chevronBackOutline, chevronForwardOutline } from 'ionicons/icons';

import type { GovernmentBuilding, GovernmentBuildingsConfig, GovernmentVillage } from '../models/government-buildings';
import { GpBuildingsService } from '../services/gp-buildings.service';
import { LanguageService } from '../services/language.service';

interface BuildingPhotoItem {
  building: GovernmentBuilding;
  villageName: string;
}

@Component({
  selector: 'app-subdomain-buildings',
  standalone: true,
  templateUrl: './subdomain-buildings.component.html',
  styleUrl: './subdomain-buildings.component.scss',
  imports: [IonIcon],
})
export class SubdomainBuildingsComponent implements OnChanges {
  private readonly buildingsService = inject(GpBuildingsService);
  readonly language = inject(LanguageService);

  @Input() subdomain = '';
  @ViewChild('photoStrip') private photoStrip?: ElementRef<HTMLDivElement>;

  readonly config = signal<GovernmentBuildingsConfig | null>(null);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly loadMessage = signal('');
  readonly selectedVillageId = signal('');
  readonly visibleVillages = computed(() => {
    const config = this.config();
    return config?.visible
      ? config.villages
          .filter((village) => village.visible)
          .map((village) => ({ ...village, buildings: village.buildings.filter((building) => building.visible) }))
      : [];
  });
  readonly displayedVillages = computed(() => {
    const selected = this.selectedVillageId();
    const villages = this.visibleVillages();
    return selected ? villages.filter((village) => village.id === selected) : villages;
  });
  readonly photoItems = computed<BuildingPhotoItem[]>(() =>
    this.displayedVillages().flatMap((village) =>
      village.buildings
        .filter((building) => building.photoUrl.trim())
        .map((building) => ({ building, villageName: village.villageName.trim() || '—' })),
    ),
  );
  readonly visibleBuildingCount = computed(() =>
    this.visibleVillages().reduce((total, village) => total + village.buildings.length, 0),
  );

  private requestId = 0;

  constructor() {
    addIcons({ businessOutline, chevronBackOutline, chevronForwardOutline });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['subdomain']) this.refresh();
  }

  refresh(): void {
    const subdomain = this.subdomain.trim();
    const requestId = ++this.requestId;
    if (!subdomain) {
      this.config.set(null);
      this.loadError.set(this.language.translate('siteNotReadyMessage'));
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.loadError.set('');
    this.loadMessage.set('');
    this.buildingsService.getPublicBuildingsBySubdomain(subdomain).subscribe({
      next: (result) => {
        if (requestId !== this.requestId) return;
        this.config.set(result.config);
        this.loadMessage.set(result.message ?? '');
        this.selectedVillageId.set('');
        this.loading.set(false);
      },
      error: () => {
        if (requestId !== this.requestId) return;
        this.config.set(null);
        this.loadError.set(this.language.translate('governmentBuildingsUnavailable'));
        this.loading.set(false);
      },
    });
  }

  selectVillage(id: string): void {
    this.selectedVillageId.set(id);
  }

  villagePillLabel(village: GovernmentVillage): string {
    const name = village.villageName.trim() || '—';
    const settlement = village.settlementLabel?.trim();
    return settlement ? `${name} · ${settlement}` : name;
  }

  buildingCountLabel(count: number): string {
    const number = new Intl.NumberFormat(
      this.language.currentLanguage() === 'mr' ? 'mr-IN' : this.language.currentLanguage() === 'hi' ? 'hi-IN' : 'en-IN',
    ).format(count);
    return this.language.translate(count === 1 ? 'countBuildingOne' : 'countBuildingMany', { count: number });
  }

  scrollPhotos(direction: -1 | 1): void {
    this.photoStrip?.nativeElement.scrollBy({ left: direction * 300, behavior: 'smooth' });
  }
}
