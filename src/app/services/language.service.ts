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
  private readonly loadedTranslations: Partial<Record<LanguageCode, Record<string, string>>> = {};

  readonly currentLanguage = signal<LanguageCode>('mr');
  readonly preferenceError = signal(false);
  readonly translationLoadError = signal('');

  constructor() {
    this.updateDocumentLanguage('mr');
  }

  async initialize(): Promise<void> {
    let language: LanguageCode = 'mr';
    try {
      const browserPreference = this.document.defaultView?.localStorage.getItem(LANGUAGE_PREFERENCE_KEY);
      const savedBrowserLanguage = browserPreference ?? null;
      if (isLanguageCode(savedBrowserLanguage)) {
        language = savedBrowserLanguage;
      } else {
        const { value } = await Preferences.get({ key: LANGUAGE_PREFERENCE_KEY });
        if (isLanguageCode(value)) language = value;
      }
    } catch {
      this.preferenceError.set(true);
    }

    this.currentLanguage.set(language);
    this.updateDocumentLanguage(language);
    try {
      await Promise.all([this.loadTranslation('mr'), this.loadTranslation(language)]);
    } catch (error) {
      this.translationLoadError.set(error instanceof Error ? error.message : 'Translation files could not be loaded.');
    }
  }

  async setLanguage(language: LanguageCode): Promise<void> {
    this.preferenceError.set(false);
    this.translationLoadError.set('');
    this.currentLanguage.set(language);
    this.updateDocumentLanguage(language);

    try {
      await this.loadTranslation(language);
    } catch (error) {
      this.translationLoadError.set(error instanceof Error ? error.message : 'Translation file could not be loaded.');
    }

    try {
      this.document.defaultView?.localStorage.setItem(LANGUAGE_PREFERENCE_KEY, language);
      await Preferences.set({ key: LANGUAGE_PREFERENCE_KEY, value: language });
    } catch (error) {
      this.preferenceError.set(true);
      throw error;
    }
  }

  translate(key: TranslationKey, params: Record<string, string> = {}): string {
    const language = this.currentLanguage();
    let value =
      this.loadedTranslations[language]?.[key] ??
      this.loadedTranslations.mr?.[key] ??
      TRANSLATIONS[language][key] ??
      TRANSLATIONS.mr[key];
    for (const [name, replacement] of Object.entries(params)) {
      value = value.replaceAll(`{${name}}`, replacement);
    }
    return value;
  }

  localize(value: LocalizedText | Partial<LocalizedText> | string | null | undefined): string {
    if (typeof value === 'string') return value;
    if (!value) return '';

    const language = this.currentLanguage();
    return value[language] || value.mr || value.en || value.hi || '';
  }

  private async loadTranslation(language: LanguageCode): Promise<void> {
    if (this.loadedTranslations[language]) return;

    const fetcher = this.document.defaultView?.fetch?.bind(this.document.defaultView);
    if (!fetcher) return;

    const assetUrl = new URL(`assets/i18n/${language}.json`, this.document.baseURI);
    const response = await fetcher(assetUrl);
    if (!response.ok) {
      throw new Error(`Failed to load ${language} translations (${response.status}).`);
    }

    const translations = (await response.json()) as Record<string, unknown>;
    this.loadedTranslations[language] = Object.fromEntries(
      Object.entries(translations).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
    );
  }

  private updateDocumentLanguage(language: LanguageCode): void {
    this.document.documentElement?.setAttribute('lang', language);
  }
}
