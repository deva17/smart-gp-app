export type LanguageCode = 'mr' | 'hi' | 'en';

export type LocalizedText = Record<LanguageCode, string>;
export type LocalizedValue = LocalizedText | Partial<LocalizedText> | string;

export const SUPPORTED_LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: 'mr', label: 'मराठी' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'en', label: 'English' },
];

export function isLanguageCode(value: string | null): value is LanguageCode {
  return value === 'mr' || value === 'hi' || value === 'en';
}
