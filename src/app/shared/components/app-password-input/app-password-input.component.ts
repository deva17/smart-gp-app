import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonIcon, IonInput } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { eye, eyeOff } from 'ionicons/icons';

@Component({
  selector: 'app-password-input',
  standalone: true,
  imports: [FormsModule, IonInput, IonButton, IonIcon],
  template: `
    <ion-input
      class="password-input"
      [label]="label"
      labelPlacement="stacked"
      [placeholder]="placeholder"
      [type]="visible ? 'text' : 'password'"
      [disabled]="disabled"
      [value]="value"
      fill="outline"
      (ionInput)="onInput($event)"
    >
      <ion-button fill="clear" slot="end" type="button" [attr.aria-label]="toggleLabel" (click)="visible = !visible">
        <ion-icon [name]="visible ? 'eye-off' : 'eye'"></ion-icon>
      </ion-button>
    </ion-input>
  `,
  styleUrls: ['./app-password-input.component.scss'],
})
export class AppPasswordInputComponent {
  @Input() label = 'Password';
  @Input() placeholder = 'Enter password';
  @Input() toggleLabel = 'Toggle password visibility';
  @Input() value = '';
  @Input() disabled = false;
  @Output() valueChange = new EventEmitter<string>();

  visible = false;

  constructor() {
    addIcons({ eye, eyeOff });
  }

  onInput(event: CustomEvent): void {
    const nextValue = (event.target as HTMLIonInputElement).value?.toString() ?? '';
    this.value = nextValue;
    this.valueChange.emit(nextValue);
  }
}
