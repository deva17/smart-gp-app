import { Component, Input } from '@angular/core';
import { IonIcon } from '@ionic/angular';

import type { DashboardItem } from '../../../models/tenant-site-config';

@Component({
  selector: 'app-dashboard-item-card',
  standalone: true,
  imports: [IonIcon],
  template: `
    <button
      type="button"
      class="dashboard-item"
      [class.quick-action]="variant === 'quick-action'"
      [attr.aria-label]="item.title"
    >
      <span class="item-icon" [class]="item.tone">
        <ion-icon [name]="item.icon"></ion-icon>
      </span>
      <strong>{{ item.title }}</strong>
      @if (variant === 'service') {
        <ion-icon class="item-arrow" name="arrow-forward-outline"></ion-icon>
      }
    </button>
  `,
  styleUrls: ['./dashboard-item-card.component.scss'],
})
export class DashboardItemCardComponent {
  @Input({ required: true }) item!: DashboardItem;
  @Input() variant: 'service' | 'quick-action' = 'service';
}
