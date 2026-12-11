import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LocalizedText } from '../models/language';

import { LanguageService } from './language.service';

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: vi.fn(),
    set: vi.fn(),
  },
}));

describe('LanguageService', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('defaults to Marathi and updates the saved language and document language', async () => {
    const savePreference = vi.mocked(Preferences.set).mockResolvedValue();
    const service = TestBed.inject(LanguageService);
    const localizedText: LocalizedText = {
      mr: 'ग्रामपंचायत',
      hi: 'ग्राम पंचायत',
      en: 'Gram Panchayat',
    };

    expect(service.currentLanguage()).toBe('mr');
    expect(service.localize(localizedText)).toBe('ग्रामपंचायत');
    expect(document.documentElement.lang).toBe('mr');

    await service.setLanguage('hi');

    expect(service.currentLanguage()).toBe('hi');
    expect(service.localize(localizedText)).toBe('ग्राम पंचायत');
    expect(document.documentElement.lang).toBe('hi');
    expect(savePreference).toHaveBeenCalledWith({
      key: 'smartgpo.language',
      value: 'hi',
    });
  });

  it('loads a supported language from preferences before use', async () => {
    vi.mocked(Preferences.get).mockResolvedValue({ value: 'en' });
    const service = TestBed.inject(LanguageService);

    await service.initialize();

    expect(service.currentLanguage()).toBe('en');
    expect(service.translate('language')).toBe('Language');
    expect(document.documentElement.lang).toBe('en');
  });
});
