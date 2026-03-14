import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from 'i18next';
import { SUPPORTED_LOCALES, saveLocale, type LocaleCode } from '@/src/i18n';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { getPhoneCode } from '@/src/store/phoneCode';
import { isLoggedIn } from '@/src/store/auth';
import type { PhoneCodeItem } from '@/src/data/phoneCodes';
import type { LoginScreen } from '@/src/features/auth/loginConstants';

export type UseLoginFormReturn = ReturnType<typeof useLoginForm>;

export function useLoginForm() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const [screen, setScreen] = useState<LoginScreen>('main');
  const [agreed, setAgreed] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [codeTimer, setCodeTimer] = useState(0);
  const [phoneCountry, setPhoneCountry] = useState<PhoneCodeItem>(() => getPhoneCode());
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  const submittingRef = useRef(false);
  const codeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentLocale =
    SUPPORTED_LOCALES.find(
      (l) => l.value === (i18n.language?.startsWith('zh') ? 'zh' : i18n.language === 'ja' ? 'ja' : 'en')
    )?.label ?? SUPPORTED_LOCALES[0].label;

  useEffect(() => {
    return () => {
      if (codeTimerRef.current) clearInterval(codeTimerRef.current);
    };
  }, []);

  useAppFocusEffect(
    useCallback(() => {
      setPhoneCountry(getPhoneCode());
    }, [])
  );

  useEffect(() => {
    if (isLoggedIn()) {
      router.replace('/(tabs)/message');
    }
  }, [router]);

  const requireAgreed = useCallback(() => {
    if (!agreed) {
      return { ok: false, message: t('login.agreeFirst') };
    }
    return { ok: true };
  }, [agreed, t]);

  const toggleLangDropdown = useCallback(() => setLangDropdownOpen((o) => !o), []);

  const handleSelectLocale = useCallback(async (value: LocaleCode) => {
    setLangDropdownOpen(false);
    await saveLocale(value);
    await i18n.changeLanguage(value);
  }, []);

  return {
    t,
    router,
    screen,
    setScreen,
    agreed,
    setAgreed,
    email,
    setEmail,
    password,
    setPassword,
    mobile,
    setMobile,
    code,
    setCode,
    codeTimer,
    setCodeTimer,
    phoneCountry,
    setPhoneCountry,
    langDropdownOpen,
    setLangDropdownOpen,
    toggleLangDropdown,
    handleSelectLocale,
    currentLocale,
    requireAgreed,
    submittingRef,
    codeTimerRef,
  };
}
