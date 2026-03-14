import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import { SUPPORTED_LOCALES, type LocaleCode } from '@/src/i18n';
import { rpx } from '@/constants/theme';
import { LOGIN_BLUE } from '@/src/features/auth/loginConstants';
import { loginStyles } from '@/src/features/auth/loginStyles';

type Props = {
  currentLocale: string;
  langDropdownOpen: boolean;
  onToggleLang: () => void;
  onSelectLocale: (value: LocaleCode) => void;
  t: (key: string) => string;
  insetsTop: number;
  children?: React.ReactNode;
};

export function LoginHeader({
  currentLocale,
  langDropdownOpen,
  onToggleLang,
  onSelectLocale,
  t,
  insetsTop,
  children,
}: Props) {
  return (
    <>
      <View style={[loginStyles.langBar, { paddingTop: Math.max(insetsTop, rpx(12)) }]}>
        <View style={loginStyles.langBarSpacer} />
        <View style={loginStyles.langDropdownWrap}>
          <Pressable onPress={onToggleLang} style={loginStyles.langBtn} hitSlop={12}>
            <Text style={loginStyles.langBtnText}>{currentLocale}</Text>
            <IconFA
              name={langDropdownOpen ? 'chevron-up' : 'chevron-down'}
              size={rpx(18)}
              color={LOGIN_BLUE}
              style={loginStyles.langBtnArrow}
            />
          </Pressable>
          {langDropdownOpen && (
            <View style={loginStyles.langDropdownList}>
              {SUPPORTED_LOCALES.map((opt) => (
                <Pressable
                  key={opt.value}
                  style={[
                    loginStyles.langDropdownItem,
                    currentLocale === opt.label && loginStyles.langDropdownItemActive,
                  ]}
                  onPress={() => onSelectLocale(opt.value as LocaleCode)}
                >
                  <Text style={loginStyles.langDropdownItemText}>{opt.label}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>
      <View style={loginStyles.main}>
        <View style={loginStyles.headerTopSpacer} />
        <View style={loginStyles.header}>
          <View style={[loginStyles.logoWrap, { backgroundColor: LOGIN_BLUE }]}>
            <Text style={loginStyles.logo}>{t('login.logoChar')}</Text>
          </View>
          <Text style={[loginStyles.title, { color: LOGIN_BLUE }]}>{t('login.appName')}</Text>
        </View>
        <View style={loginStyles.mainSpacer} />
        {children}
      </View>
    </>
  );
}
