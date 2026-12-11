import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

import type { TranslationKey } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';
import type { LanguageCode, LocalizedText } from '../models/language';
import { isLanguageCode } from '../models/language';

const LANGUAGE_PREFERENCE_KEY = 'smartgpo.language';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);

  readonly currentLanguage = signal<LanguageCode>('mr');
  readonly preferenceError = signal(false);

  constructor() {
    this.updateDocumentLanguage('mr');
  }

  async initialize(): Promise<void> {
    try {
      const { value } = await Preferences.get({ key: LANGUAGE_PREFERENCE_KEY });
      if (isLanguageCode(value)) {
        this.currentLanguage.set(value);
        this.updateDocumentLanguage(value);
      }
    } catch {
      this.preferenceError.set(true);
    }
  }

  async setLanguage(language: LanguageCode): Promise<void> {
    this.preferenceError.set(false);
    try {
      await Preferences.set({ key: LANGUAGE_PREFERENCE_KEY, value: language });
      this.currentLanguage.set(language);
      this.updateDocumentLanguage(language);
    } catch (error) {
      this.preferenceError.set(true);
      throw error;
    }
  }

  translate(key: TranslationKey, params: Record<string, string> = {}): string {
    let value = TRANSLATIONS[this.currentLanguage()][key];
    for (const [name, replacement] of Object.entries(params)) {
      value = value.replaceAll(`{${name}}`, replacement);
    }
    return value;
  }

  localize(value: LocalizedText): string {
    return value[this.currentLanguage()];
  }

  private updateDocumentLanguage(language: LanguageCode): void {
    this.document.documentElement?.setAttribute('lang', language);
  }
}
