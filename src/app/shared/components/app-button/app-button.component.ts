import { Component, EventEmitter, Input, Output } from '@angular/core';
import { IonButton, IonSpinner } from '@ionic/angular';

@Component({
  selector: 'app-button',
  standalone: true,
  imports: [IonButton, IonSpinner],
  template: `
    <ion-button
      [type]="type"
      [color]="color"
      [expand]="expand"
      [fill]="fill"
      [disabled]="disabled || loading"
      (click)="pressed.emit($event)"
    >
      @if (loading) {
        <ion-spinner name="crescent"></ion-spinner>
      } @else {
        <ng-content></ng-content>
      }
    </ion-button>
  `,
  styleUrls: ['./app-button.component.scss'],
})
export class AppButtonComponent {
  @Input() type: 'button' | 'submit' | 'reset' = 'button';
  @Input() color = 'primary';
  @Input() expand: 'block' | 'full' | undefined;
  @Input() fill: 'clear' | 'default' | 'outline' | 'solid' = 'solid';
  @Input() disabled = false;
  @Input() loading = false;
  @Output() pressed = new EventEmitter<Event>();
}
