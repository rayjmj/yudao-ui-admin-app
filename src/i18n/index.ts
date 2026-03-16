/**
 * i18n 多语言：中、英、日
 * 语言切换后立即生效，持久化到 AsyncStorage
 */
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LOCALE_KEY = '@yudao_app_locale';

const resources = {
  zh: { translation: require('../locales/zh.json') },
  en: { translation: require('../locales/en.json') },
  ja: { translation: require('../locales/ja.json') },
};

export const SUPPORTED_LOCALES = [
  { value: 'zh', label: '简体中文' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
] as const;

export type LocaleCode = (typeof SUPPORTED_LOCALES)[number]['value'];

export async function getSavedLocale(): Promise<LocaleCode> {
  try {
    const saved = await AsyncStorage.getItem(LOCALE_KEY);
    if (saved) {
      if (saved === 'zh-CN') return 'zh';
      if (['zh', 'en', 'ja'].includes(saved)) return saved as LocaleCode;
    }
  } catch (e: unknown) {
    if (__DEV__) console.warn('[i18n] getSavedLocale failed', e);
  }
  return 'zh';
}

export async function saveLocale(locale: LocaleCode): Promise<void> {
  try {
    await AsyncStorage.setItem(LOCALE_KEY, locale);
  } catch (e: unknown) {
    if (__DEV__) console.warn('[i18n] saveLocale failed', e);
  }
}

export function initI18n(): void {
  i18n.use(initReactI18next).init({
    resources,
    lng: 'zh',
    fallbackLng: 'zh',
    interpolation: { escapeValue: false },
    // React Native (Hermes) 无完整 Intl.PluralRules，用 v3 兼容格式避免报错
    compatibilityJSON: 'v3',
  });
}
