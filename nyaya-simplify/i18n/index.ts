// ---------------------------------------------------------------------------
// i18n — lookup + React binding.
//
//   const { t, locale, setLocale } = useTranslation();
//   t('journey.stepsDone', { done: 3, total: 24 })
//
// The active locale lives in AppContext (persisted via AsyncStorage) so every
// screen re-renders together the moment the user switches language.
// ---------------------------------------------------------------------------
import { useCallback } from 'react';

import { useAppContext } from '@/contexts/AppContext';
import {
  DEFAULT_LOCALE,
  TRANSLATIONS,
  type LocaleCode,
  type TranslationKey,
} from '@/i18n/translations';

export type { LocaleCode, TranslationKey };

export type TranslationParams = Record<string, string | number>;

/**
 * Look a key up in `locale` and fill any `{placeholder}` tokens.
 * Falls back to English, then to the key itself, so a missing string is
 * always visible rather than blank.
 */
export function translate(
  locale: LocaleCode,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  const table = TRANSLATIONS[locale] ?? TRANSLATIONS[DEFAULT_LOCALE];
  let value = table[key] ?? TRANSLATIONS[DEFAULT_LOCALE][key] ?? key;

  if (params) {
    for (const token of Object.keys(params)) {
      value = value.split(`{${token}}`).join(String(params[token]));
    }
  }

  return value;
}

/** Translation hook — reads and sets the app-wide language. */
export function useTranslation() {
  const { locale, setLocale } = useAppContext();

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) =>
      translate(locale, key, params),
    [locale],
  );

  return { t, locale, setLocale };
}
