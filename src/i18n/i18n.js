import i18n from 'i18next';
import detector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import en from './locales/en/defaults.json';
import ja from './locales/ja/defaults.json';

export const resources = {
  en: {
    translation: en,
  },
  ja: {
    translation: ja,
  },
};

export const LANGUAGES = {
  EN: 'en',
  JA: 'ja',
};

i18n
  .use(detector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: { default: [LANGUAGES.EN] },
    nsSeparator: false,
    detection: {
      order: ['querystring', 'cookie', 'localStorage', 'navigator', 'htmlTag'],
      lookupQuerystring: 'lang',
      lookupCookie: 'i18n',
      lookupLocalStorage: 'i18App',
      caches: ['localStorage', 'cookie'],
    },
  });

export default i18n;

export function getCurrentLanguage() {
  return localStorage.getItem('i18App');
}
