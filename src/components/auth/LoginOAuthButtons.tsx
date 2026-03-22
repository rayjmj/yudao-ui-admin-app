import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { loginStyles } from '@/src/features/auth/loginStyles';

type Props = {
  onAccountLogin: () => void;
  onPhoneLogin: () => void;
  t: (key: string) => string;
};

export function LoginOAuthButtons({
  onAccountLogin,
  onPhoneLogin,
  t,
}: Props) {
  return (
    <View style={loginStyles.actions}>
      <Pressable
        style={loginStyles.btnMain}
        onPress={onAccountLogin}
        accessibilityLabel={t('login.accountLogin')}
        accessibilityRole="button"
      >
        <Text style={loginStyles.btnMainText}>{t('login.accountLogin')}</Text>
      </Pressable>

      <Pressable onPress={onPhoneLogin} style={loginStyles.otherLink} accessibilityLabel={t('login.phoneLogin')} accessibilityRole="button">
        <Text style={loginStyles.otherLinkText}>{t('login.phoneLogin')}</Text>
      </Pressable>
    </View>
  );
}
