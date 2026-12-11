import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-section-heading',
  standalone: true,
  template: `
    <div class="section-heading">
      <div>
        @if (eyebrow) {
          <p class="eyebrow">{{ eyebrow }}</p>
        }
        <h2>{{ title }}</h2>
        @if (description) {
          <p class="description">{{ description }}</p>
        }
      </div>
      <ng-content></ng-content>
    </div>
  `,
  styleUrls: ['./section-heading.component.scss'],
})
export class SectionHeadingComponent {
  @Input() eyebrow = '';
  @Input() title = '';
  @Input() description = '';
}
