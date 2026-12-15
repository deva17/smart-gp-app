import { Component, Input, computed, inject, signal } from '@angular/core';
import type { OnChanges, SimpleChanges } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { businessOutline, callOutline, locationOutline } from 'ionicons/icons';

import type { LocalBusinessRecord } from '../models/local-business';
import { LocalBusinessesService } from '../services/local-businesses.service';

@Component({
  selector: 'app-subdomain-local-businesses',
  standalone: true,
  templateUrl: './subdomain-local-businesses.component.html',
  styleUrl: './subdomain-local-businesses.component.scss',
  imports: [IonIcon],
})
export class SubdomainLocalBusinessesComponent implements OnChanges {
  private readonly businessesService = inject(LocalBusinessesService);

  @Input() subdomain = '';

  readonly businesses = signal<LocalBusinessRecord[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly selectedCategory = signal('');
  readonly categories = computed(() => [
    ...new Set(
      this.businesses()
        .map((business) => business.category.trim())
        .filter((category) => category && category !== '—'),
    ),
  ]);
  readonly displayedBusinesses = computed(() => {
    const category = this.selectedCategory();
    return category ? this.businesses().filter((business) => business.category.trim() === category) : this.businesses();
  });

  private requestId = 0;

  constructor() {
    addIcons({ businessOutline, callOutline, locationOutline });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['subdomain']) this.refresh();
  }

  selectCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  private refresh(): void {
    const subdomain = this.subdomain.trim();
    const requestId = ++this.requestId;
    this.selectedCategory.set('');
    if (!subdomain) {
      this.businesses.set([]);
      this.loadError.set('स्थानिक व्यवसायांची वेबसाइट ओळख उपलब्ध नाही.');
      return;
    }

    this.loading.set(true);
    this.loadError.set('');
    this.businessesService.getPublicBusinessesBySubdomain(subdomain).then(
      (businesses) => {
        if (requestId !== this.requestId) return;
        this.businesses.set(businesses);
        this.loading.set(false);
      },
      (error: unknown) => {
        if (requestId !== this.requestId) return;
        this.businesses.set([]);
        this.loadError.set(error instanceof Error ? error.message : 'स्थानिक व्यवसायांची माहिती सध्या उपलब्ध नाही.');
        this.loading.set(false);
      },
    );
  }
}
