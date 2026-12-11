import { Component, Input } from '@angular/core';
import { IonIcon } from '@ionic/angular';

import type { SummaryCard } from '../../../models/tenant-site-config';

@Component({
  selector: 'app-summary-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <article class="summary-card">
      <div class="summary-icon" [class]="card.tone">
        <ion-icon [name]="card.icon"></ion-icon>
      </div>
      <div class="summary-copy">
        <strong>{{ card.value }}</strong>
        <span>{{ card.label }}</span>
      </div>
    </article>
  `,
  styleUrls: ['./summary-card.component.scss'],
})
export class SummaryCardComponent {
  @Input({ required: true }) card!: SummaryCard;
}
