import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonInput } from '@ionic/angular';

@Component({
  selector: 'app-input',
  standalone: true,
  imports: [FormsModule, IonInput],
  template: `
    <ion-input
      class="app-input"
      [label]="label"
      labelPlacement="stacked"
      [placeholder]="placeholder"
      [type]="type"
      [disabled]="disabled"
      [clearInput]="clearInput"
      [fill]="fill"
      [value]="value"
      (ionInput)="onInput($event)"
    ></ion-input>
  `,
  styleUrls: ['./app-input.component.scss'],
})
export class AppInputComponent {
  @Input() label = '';
  @Input() placeholder = '';
  @Input() type: 'text' | 'email' | 'number' | 'tel' | 'password' = 'text';
  @Input() value = '';
  @Input() disabled = false;
  @Input() clearInput = false;
  @Input() fill: 'solid' | 'outline' = 'outline';
  @Output() valueChange = new EventEmitter<string>();

  onInput(event: CustomEvent) {
    const nextValue = (event.target as HTMLIonInputElement).value?.toString() ?? '';
    this.value = nextValue;
    this.valueChange.emit(nextValue);
  }
}
