import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { loginStyles } from '@/src/features/auth/loginStyles';

type Props = {
  agreed: boolean;
  onWechatLogin: () => void;
  onEmailLogin: () => void;
  onPhoneLogin: () => void;
  t: (key: string) => string;
};

export function LoginOAuthButtons({
  agreed,
  onWechatLogin,
  onEmailLogin,
  onPhoneLogin,
  t,
}: Props) {
  return (
    <View style={loginStyles.actions}>
      <Pressable
        style={[loginStyles.btnWechat, !agreed && loginStyles.btnWechatDisabled]}
        onPress={onWechatLogin}
        accessibilityLabel={t('login.wechatLogin')}
        accessibilityRole="button"
      >
        <Text style={loginStyles.btnWechatText}>{t('login.wechatLogin')}</Text>
      </Pressable>

      <View style={loginStyles.otherRow}>
        <Pressable onPress={onEmailLogin} style={loginStyles.otherLink} accessibilityLabel={t('login.emailLogin')} accessibilityRole="button">
          <Text style={loginStyles.otherLinkText}>{t('login.emailLogin')}</Text>
        </Pressable>
        <View style={loginStyles.otherDivider} />
        <Pressable onPress={onPhoneLogin} style={loginStyles.otherLink} accessibilityLabel={t('login.phoneLogin')} accessibilityRole="button">
          <Text style={loginStyles.otherLinkText}>{t('login.phoneLogin')}</Text>
        </Pressable>
      </View>
    </View>
  );
}
