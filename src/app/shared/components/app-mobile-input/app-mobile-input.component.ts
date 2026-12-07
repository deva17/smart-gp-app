import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonInput, IonItem, IonText } from '@ionic/angular';

@Component({
  selector: 'app-mobile-input',
  standalone: true,
  imports: [FormsModule, IonItem, IonInput, IonText],
  template: `
    <ion-item class="mobile-field" lines="none">
      <ion-text class="country-code" slot="start">+91</ion-text>
      <ion-input
        [label]="label"
        labelPlacement="stacked"
        type="tel"
        inputmode="tel"
        [placeholder]="placeholder"
        [maxlength]="10"
        [disabled]="disabled"
        [value]="value"
        (ionInput)="onInput($event)"
      ></ion-input>
    </ion-item>
  `,
  styleUrls: ['./app-mobile-input.component.scss'],
})
export class AppMobileInputComponent {
  @Input() label = 'Mobile number';
  @Input() placeholder = 'Enter 10-digit number';
  @Input() value = '';
  @Input() disabled = false;
  @Output() valueChange = new EventEmitter<string>();

  onInput(event: CustomEvent) {
    const digits = (event.target as HTMLIonInputElement).value?.toString().replace(/\D/g, '').slice(0, 10) ?? '';
    this.value = digits;
    this.valueChange.emit(digits);
  }
}
