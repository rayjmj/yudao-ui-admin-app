import React from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme } from '@/constants/theme';
import { loginStyles } from '@/src/features/auth/loginStyles';
import type { LoginScreen } from '@/src/features/auth/loginConstants';
import type { PhoneCodeItem } from '@/src/data/phoneCodes';

type BaseFormProps = {
  loading: boolean;
  t: (key: string, opts?: Record<string, string | number>) => string;
  onBack: () => void;
  insetsTop: number;
};

type EmailFormProps = BaseFormProps & {
  screen: 'email';
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  onSubmit: () => void;
};

type PhoneFormProps = BaseFormProps & {
  screen: 'phone';
  mobile: string;
  setMobile: (v: string) => void;
  code: string;
  setCode: (v: string) => void;
  codeTimer: number;
  phoneCountry: PhoneCodeItem;
  onGetCode: () => void;
  onSubmit: () => void;
  onPhoneCodePress: () => void;
};

type Props = EmailFormProps | PhoneFormProps;

export function LoginForm(props: Props) {
  const { loading, t, onBack, insetsTop } = props;

  if (props.screen === 'email') {
    return (
      <KeyboardAvoidingView
        style={loginStyles.page}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[loginStyles.formSafeTop, { height: Math.max(24, insetsTop - 28) }]} />
        <ScrollView
          contentContainerStyle={loginStyles.scrollContentForm}
          keyboardShouldPersistTaps="handled"
        >
          <View style={loginStyles.formNavBar}>
            <Pressable style={loginStyles.formNavBack} onPress={onBack} hitSlop={12} accessibilityLabel={t('common.back')} accessibilityRole="button">
              <Text style={loginStyles.formNavBackIcon}>{'‹'}</Text>
            </Pressable>
            <View style={loginStyles.formNavTitlePlaceholder} />
          </View>
          <View style={loginStyles.formCard}>
            <Text style={loginStyles.formTitleLeft}>{t('login.accountLogin')}</Text>
            <SafeTextInput
              style={loginStyles.input}
              placeholder={t('login.placeholderEmail')}
              placeholderTextColor={Theme.textPlaceholder}
              value={props.email}
              onChangeText={props.setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!loading}
              accessibilityLabel={t('login.placeholderEmail')}
            />
            <SafeTextInput
              style={[loginStyles.input, loginStyles.inputLast]}
              placeholder={t('login.placeholderPassword')}
              placeholderTextColor={Theme.textPlaceholder}
              value={props.password}
              onChangeText={props.setPassword}
              secureTextEntry
              editable={!loading}
              accessibilityLabel={t('login.placeholderPassword')}
            />
            <Pressable
              style={[loginStyles.btnPrimary, loginStyles.btnBlue]}
              onPress={props.onSubmit}
              disabled={loading}
              accessibilityLabel={t('login.submit')}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={loginStyles.btnPrimaryText}>{t('login.submit')}</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={loginStyles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[loginStyles.formSafeTop, { height: Math.max(24, insetsTop - 28) }]} />
      <ScrollView
        contentContainerStyle={loginStyles.scrollContentForm}
        keyboardShouldPersistTaps="handled"
      >
        <View style={loginStyles.formNavBar}>
          <Pressable style={loginStyles.formNavBack} onPress={onBack} hitSlop={12} accessibilityLabel={t('common.back')} accessibilityRole="button">
            <Text style={loginStyles.formNavBackIcon}>{'‹'}</Text>
          </Pressable>
          <View style={loginStyles.formNavTitlePlaceholder} />
        </View>
        <View style={loginStyles.formCard}>
          <Text style={loginStyles.formTitleLeft}>{t('login.phoneLogin')}</Text>
          <View style={loginStyles.phoneRowWrap}>
            <View style={[loginStyles.codeRow, loginStyles.codeRowInWrap]}>
              <Pressable style={loginStyles.phoneCodeSelector} onPress={props.onPhoneCodePress} accessibilityLabel={t('login.selectCountryCode')} accessibilityRole="button">
                <Text style={loginStyles.phoneCodeText}>+{props.phoneCountry.code}</Text>
                <Text style={loginStyles.phoneCodeArrow}>∨</Text>
              </Pressable>
              <SafeTextInput
                style={[loginStyles.input, loginStyles.inputFlex, loginStyles.inputNoUnderline]}
                placeholder={t('login.placeholderPhone')}
                placeholderTextColor={Theme.textPlaceholder}
                value={props.mobile}
                onChangeText={props.setMobile}
                keyboardType="phone-pad"
                editable={!loading}
                accessibilityLabel={t('login.placeholderPhone')}
              />
            </View>
          </View>
          <View style={loginStyles.codeInputRow}>
            <SafeTextInput
              style={[loginStyles.input, loginStyles.inputInCodeRow]}
              placeholder={t('login.placeholderCode')}
              placeholderTextColor={Theme.textPlaceholder}
              value={props.code}
              onChangeText={props.setCode}
              keyboardType="number-pad"
              editable={!loading}
              accessibilityLabel={t('login.placeholderCode')}
            />
            <Pressable
              style={[loginStyles.codeBtnInline, props.codeTimer > 0 && loginStyles.codeBtnDisabled]}
              onPress={props.onGetCode}
              disabled={props.codeTimer > 0}
              accessibilityLabel={t('login.getCode')}
              accessibilityRole="button"
            >
              <Text style={loginStyles.codeBtnText}>
                {props.codeTimer > 0
                  ? t('login.codeCountdown', { count: props.codeTimer })
                  : t('login.getCode')}
              </Text>
            </Pressable>
          </View>
          <Pressable
            style={[loginStyles.btnPrimary, loginStyles.btnBlue]}
            onPress={props.onSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={loginStyles.btnPrimaryText}>{t('login.submit')}</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
