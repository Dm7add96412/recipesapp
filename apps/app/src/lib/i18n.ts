import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { DEFAULT_LANG, type Lang } from '@recipes/shared';
import en from '../locales/en.json';
import fi from '../locales/fi.json';

const STORAGE_KEY = 'recipes.lang';

function storedLang(): Lang {
  try {
    const v = globalThis.localStorage?.getItem(STORAGE_KEY);
    return v === 'fi' || v === 'en' ? v : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, fi: { translation: fi } },
    lng: storedLang(),
    fallbackLng: DEFAULT_LANG,
    interpolation: { escapeValue: false },
    returnNull: false,
  });
} else {
  // A dev reload re-runs this module with i18n already set up: load the current texts, so new keys show.
  i18n.addResourceBundle('en', 'translation', en, true, true);
  i18n.addResourceBundle('fi', 'translation', fi, true, true);
}

export function useLang(): { lang: Lang; setLang(l: Lang): void } {
  const { i18n: inst } = useTranslation();
  const lang: Lang = inst.language === 'fi' ? 'fi' : 'en';
  return {
    lang,
    setLang(l) {
      try { globalThis.localStorage?.setItem(STORAGE_KEY, l); } catch { /* storage unavailable */ }
      void inst.changeLanguage(l);
    },
  };
}

export { i18n };
