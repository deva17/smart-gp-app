import { Component, inject, signal } from '@angular/core';
import { IonSelect, IonSelectOption } from '@ionic/angular';

import { isLanguageCode, SUPPORTED_LANGUAGES } from '../../../models/language';
import { LanguageService } from '../../../services/language.service';

@Component({
  selector: 'app-language-selector',
  standalone: true,
  imports: [IonSelect, IonSelectOption],
  template: `
    <ion-select
      class="language-select"
      [attr.aria-label]="language.translate('language')"
      [value]="language.currentLanguage()"
      [disabled]="saving()"
      interface="popover"
      (ionChange)="changeLanguage($event)"
    >
      @for (option of languages; track option.code) {
        <ion-select-option [value]="option.code">{{ option.label }}</ion-select-option>
      }
    </ion-select>
    @if (language.preferenceError()) {
      <span class="language-error" role="alert">
        {{ language.translate('languagePreferenceFailed') }}
      </span>
    }
    @if (language.translationLoadError()) {
      <span class="language-error" role="alert">
        {{ language.translationLoadError() }}
      </span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .language-select {
      min-width: 100px;
      --padding-start: 10px;
      --padding-end: 10px;
      --border-radius: 10px;
      color: #172554;
      font-size: 13px;
    }

    .language-select::part(icon) {
      pointer-events: none;
    }

    @media (max-width: 480px) {
      .language-select {
        min-width: 72px;
        font-size: 11px;
      }
    }

    .language-error {
      max-width: 180px;
      color: #b91c1c;
      font-size: 11px;
    }
  `,
})
export class LanguageSelectorComponent {
  readonly language = inject(LanguageService);
  readonly languages = SUPPORTED_LANGUAGES;
  readonly saving = signal(false);

  async changeLanguage(event: CustomEvent<{ value: string }>): Promise<void> {
    const value = event.detail.value;
    if (!isLanguageCode(value)) {
      return;
    }

    this.saving.set(true);
    try {
      await this.language.setLanguage(value);
    } catch {
      // The service exposes the persistence error to this selector.
    } finally {
      this.saving.set(false);
    }
  }
}
