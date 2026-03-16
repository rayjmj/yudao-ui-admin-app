import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLoginForm, useLoginSubmit } from '@/src/hooks/auth';
import { LoginHeader, LoginOAuthButtons, LoginForm } from '@/src/components/auth';
import { loginStyles } from '@/src/features/auth/loginStyles';
import { getAgreementByType } from '@/src/services/system/agreement';
import { setAgreementCache } from '@/src/utils/agreementCache';
import { WebView } from 'react-native-webview';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [webviewReady, setWebviewReady] = useState(false);

  const form = useLoginForm();
  const submit = useLoginSubmit(form, loading, setLoading);

  const {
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
    phoneCountry,
    langDropdownOpen,
    setLangDropdownOpen,
    toggleLangDropdown,
    handleSelectLocale,
    currentLocale,
    t,
    router,
  } = form;

  // 预拉取常用协议内容（软件协议 + 隐私政策），进入协议页时可秒开
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [software, privacy] = await Promise.allSettled([
          getAgreementByType('software_agreement'),
          getAgreementByType('privacy_policy'),
        ]);
        if (cancelled) return;
        if (software.status === 'fulfilled') {
          setAgreementCache('software_agreement', software.value);
        }
        if (privacy.status === 'fulfilled') {
          setAgreementCache('privacy_policy', privacy.value);
        }
      } catch {
        // 忽略预拉取失败
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (screen === 'email') {
    return (
      <LoginForm
        screen="email"
        loading={loading}
        t={t}
        onBack={() => setScreen('main')}
        insetsTop={insets.top}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        onSubmit={submit.handleAccountLogin}
      />
    );
  }

  if (screen === 'phone') {
    return (
      <LoginForm
        screen="phone"
        loading={loading}
        t={t}
        onBack={() => setScreen('main')}
        insetsTop={insets.top}
        mobile={mobile}
        setMobile={setMobile}
        code={code}
        setCode={setCode}
        codeTimer={codeTimer}
        phoneCountry={phoneCountry}
        onGetCode={submit.handleGetCode}
        onSubmit={submit.handleSmsLogin}
        onPhoneCodePress={() => router.push('/phone-code')}
      />
    );
  }

  return (
    <View style={loginStyles.page}>
      <View style={loginStyles.pageContent}>
        {langDropdownOpen && (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setLangDropdownOpen(false)}
            accessibilityLabel={t('login.selectLanguage')}
            accessibilityRole="button"
          />
        )}
        <LoginHeader
          currentLocale={currentLocale}
          langDropdownOpen={langDropdownOpen}
          onToggleLang={toggleLangDropdown}
          onSelectLocale={handleSelectLocale}
          t={t}
          insetsTop={insets.top}
        >
          <LoginOAuthButtons
            agreed={agreed}
            onWechatLogin={submit.handleWechatLogin}
            onEmailLogin={submit.openEmail}
            onPhoneLogin={submit.openPhone}
            t={t}
          />
        </LoginHeader>

        <View style={loginStyles.footer}>
          <View style={loginStyles.footerSpacer} />
          <Pressable style={loginStyles.checkWrap} onPress={() => setAgreed((a) => !a)}>
            <View style={[loginStyles.checkbox, agreed && loginStyles.checkboxChecked]}>
              {agreed && <Text style={loginStyles.checkMark}>✓</Text>}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={loginStyles.agreementScrollContent}
              style={loginStyles.agreementScroll}
            >
              <Text style={loginStyles.agreementText}>
                {t('login.agreePrefix')}{' '}
                <Text
                  style={loginStyles.agreementLink}
                  onPress={() => router.push('/agreement?type=software_agreement')}
                >
                  {t('agreement.software_agreement')}
                </Text>
                {t('login.and')}
                <Text
                  style={loginStyles.agreementLink}
                  onPress={() => router.push('/agreement?type=privacy_policy')}
                >
                  {t('agreement.privacy_policy')}
                </Text>
              </Text>
            </ScrollView>
          </Pressable>
          <View style={loginStyles.footerSpacer} />
        </View>
      </View>
      {/* Harmony / Android 提前预热 WebView，引擎和进程先拉起来，进入协议页更流畅 */}
      {(Platform.OS === 'android' || (Platform.OS as string) === 'harmony') && !webviewReady && (
        <View style={{ width: 0, height: 0, opacity: 0 }}>
          <WebView
            // 使用 about:blank 预热，避免 ArkWeb 对 data: URL 打 warning
            source={{ uri: 'about:blank' }}
            onLoadEnd={() => setWebviewReady(true)}
          />
        </View>
      )}
    </View>
  );
}
