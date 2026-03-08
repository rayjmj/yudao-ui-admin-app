import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Linking,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import i18n from 'i18next';
import { SUPPORTED_LOCALES, saveLocale, type LocaleCode } from '@/src/i18n';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { IconFA } from '@/src/platform/IconFA';
import {
  login,
  getSocialAuthRedirectUrl,
  sendSmsCode,
  SOCIAL_TYPE_WECHAT_OPEN,
  socialLogin,
  smsLogin,
} from '@/src/services/auth';
import { saveAuth, isLoggedIn } from '@/src/store/auth';
import { setCachedUserProfile } from '@/src/store/userProfile';
import { getUserProfile } from '@/src/services/user';
import { getPhoneCode } from '@/src/store/phoneCode';
import type { PhoneCodeItem } from '@/src/data/phoneCodes';
import { registerForPushNotificationsAsync } from '@/src/utils/notificationSetup';
import { getPushPreferences } from '@/src/utils/pushPreferences';
import { getImInit, updateTokenFromInit } from '@/src/services/im/rocketChat';
import * as ExpoLinking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';

const LOGIN_BLUE = '#409EFF';

type Screen = 'main' | 'email' | 'phone';

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const params = useLocalSearchParams<{ code?: string; state?: string; error?: string; error_description?: string }>();
  const insets = useSafeAreaInsets();
  const [screen, setScreen] = useState<Screen>('main');
  const [agreed, setAgreed] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [codeTimer, setCodeTimer] = useState(0);
  const [phoneCountry, setPhoneCountry] = useState<PhoneCodeItem>(() => getPhoneCode());

  const [loading, setLoading] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const currentLocale =
    SUPPORTED_LOCALES.find(
      (l) => l.value === (i18n.language?.startsWith('zh') ? 'zh' : (i18n.language === 'ja' ? 'ja' : 'en'))
    )?.label ?? SUPPORTED_LOCALES[0].label;
  const submittingRef = useRef(false);
  const socialCallbackHandledRef = useRef<string | null>(null);
  const codeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 卸载时清除验证码倒计时定时器
  React.useEffect(() => {
    return () => {
      if (codeTimerRef.current) clearInterval(codeTimerRef.current);
    };
  }, []);

  useAppFocusEffect(
    React.useCallback(() => {
      setPhoneCountry(getPhoneCode());
    }, [])
  );

  React.useEffect(() => {
    if (isLoggedIn()) {
      router.replace('/(tabs)/message');
    }
  }, [router]);

  React.useEffect(() => {
    const code = typeof params.code === 'string' ? params.code : '';
    const state = typeof params.state === 'string' ? params.state : '';
    const authError = typeof params.error_description === 'string'
      ? params.error_description
      : typeof params.error === 'string'
        ? params.error
        : '';
    const callbackKey = `${code}|${state}|${authError}`;
    if (socialCallbackHandledRef.current === callbackKey) return;
    if (!code && !authError) return;
    socialCallbackHandledRef.current = callbackKey;
    if (authError) {
      Alert.alert(t('login.wechatFailed'), authError);
      return;
    }
    if (!code || !state) {
      Alert.alert(t('login.wechatFailed'), t('login.wechatCallbackMissing'));
      return;
    }
    const doSocialLogin = async () => {
      setLoading(true);
      try {
        const res = await socialLogin(SOCIAL_TYPE_WECHAT_OPEN, code, state);
        await saveAuth({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          tenantId: res.tenantId,
          userId: res.userId,
        });
        try {
          const profile = await getUserProfile();
          await setCachedUserProfile(profile);
        } catch {
          // 忽略
        }
        try {
          const init = await Promise.race([
            getImInit(),
            new Promise<null>((r) => setTimeout(() => r(null), 2500)),
          ]);
          if (init?.token) updateTokenFromInit(init);
        } catch {
          // 忽略
        }
        getPushPreferences().catch(() => {});
        registerForPushNotificationsAsync();
        router.replace('/(tabs)');
      } catch (e) {
        Alert.alert(t('login.wechatFailed'), e instanceof Error ? e.message : t('common.retryLater'));
      } finally {
        setLoading(false);
      }
    };
    doSocialLogin().catch(() => undefined);
  }, [params.code, params.error, params.error_description, params.state, router]);

  const requireAgreed = () => {
    if (!agreed) {
      Alert.alert(t('settings.tip'), t('login.agreeFirst'));
      return false;
    }
    return true;
  };

  const handleAccountLogin = async () => {
    const u = email.trim();
    if (!u) {
      Alert.alert(t('settings.tip'), t('login.enterEmail'));
      return;
    }
    if (!password) {
      Alert.alert(t('settings.tip'), t('login.enterPassword'));
      return;
    }
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    try {
      const res = await login({ username: u, password });
      await saveAuth({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        tenantId: res.tenantId,
        userId: res.userId,
      });
      try {
        const profile = await getUserProfile();
        await setCachedUserProfile(profile);
      } catch {
        // 忽略，侧栏用缓存无则显示「未获取」
      }
      // 登录后预取 IM token/init，再进 tabs，保证 iOS/Android 切换后消息列表一致
      try {
        const init = await Promise.race([
          getImInit(),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]);
        if (init?.token) updateTokenFromInit(init);
      } catch {
        // 忽略，消息页会重试拉取
      }
      getPushPreferences().catch(() => {});
      registerForPushNotificationsAsync();
      router.replace('/(tabs)');
    } catch (e) {
      const raw = e instanceof Error ? e.message : t('login.failed');
      const msg =
        raw === 'Network request failed'
          ? t('login.networkError')
          : raw;
      Alert.alert(t('login.failed'), msg);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const fullMobile = () => (phoneCountry.code + mobile.trim()).replace(/\D/g, '');

  const handleGetCode = async () => {
    const m = mobile.trim();
    if (!m) {
      Alert.alert(t('settings.tip'), t('login.enterMobile'));
      return;
    }
    if (codeTimer > 0) return;
    try {
      await sendSmsCode(fullMobile(), 21);
      Alert.alert(t('settings.tip'), t('login.codeSent'));
      setCodeTimer(60);
      if (codeTimerRef.current) clearInterval(codeTimerRef.current);
      codeTimerRef.current = setInterval(() => {
        setCodeTimer((c) => {
          if (c <= 1 && codeTimerRef.current) {
            clearInterval(codeTimerRef.current);
            codeTimerRef.current = null;
          }
          return c - 1;
        });
      }, 1000);
    } catch (e) {
      Alert.alert(t('login.sendFailed'), e instanceof Error ? e.message : t('common.retryLater'));
      setCodeTimer(0);
      if (codeTimerRef.current) {
        clearInterval(codeTimerRef.current);
        codeTimerRef.current = null;
      }
    }
  };

  const handleSmsLogin = async () => {
    const m = mobile.trim();
    if (!m) {
      Alert.alert(t('settings.tip'), t('login.enterMobile'));
      return;
    }
    if (!code.trim()) {
      Alert.alert(t('settings.tip'), t('login.enterCode'));
      return;
    }
    const mobileStr = fullMobile();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    try {
      const res = await smsLogin({ mobile: mobileStr, code: code.trim() });
      await saveAuth({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        tenantId: res.tenantId,
        userId: res.userId,
      });
      try {
        const profile = await getUserProfile();
        await setCachedUserProfile(profile);
      } catch {
        // 忽略
      }
      try {
        const init = await Promise.race([
          getImInit(),
          new Promise<null>((r) => setTimeout(() => r(null), 2500)),
        ]);
        if (init?.token) updateTokenFromInit(init);
      } catch {
        // 忽略
      }
      getPushPreferences().catch(() => {});
      registerForPushNotificationsAsync();
      router.replace('/(tabs)');
    } catch (e) {
      Alert.alert(t('login.failed'), e instanceof Error ? e.message : t('login.checkCode'));
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleWechatLogin = async () => {
    if (!requireAgreed()) return;
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    try {
      const redirectUri = ExpoLinking.createURL('login');
      const authorizeUrl = await getSocialAuthRedirectUrl(SOCIAL_TYPE_WECHAT_OPEN, redirectUri);
      await Linking.openURL(authorizeUrl);
    } catch (e) {
      Alert.alert(t('login.wechatLogin'), e instanceof Error ? e.message : t('login.wechatUnavailable'));
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const openEmail = () => {
    if (!requireAgreed()) return;
    setScreen('email');
  };

  const openPhone = () => {
    if (!requireAgreed()) return;
    setScreen('phone');
  };

  const toggleLangDropdown = () => setLangDropdownOpen((o) => !o);

  const handleSelectLocale = async (value: LocaleCode) => {
    setLangDropdownOpen(false);
    await saveLocale(value);
    await i18n.changeLanguage(value);
  };

  if (screen === 'email') {
    return (
      <KeyboardAvoidingView
        style={styles.page}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.formSafeTop, { height: Math.max(24, insets.top - 28) }]} />
        <View style={styles.formNavBar}>
          <Pressable style={styles.formNavBack} onPress={() => setScreen('main')} hitSlop={12}>
            <Text style={styles.formNavBackIcon}>{'‹'}</Text>
          </Pressable>
          <View style={styles.formNavTitlePlaceholder} />
        </View>
        <ScrollView
          contentContainerStyle={styles.scrollContentForm}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formCard}>
            <Text style={styles.formTitleLeft}>{t('login.emailLogin')}</Text>
            <SafeTextInput
              style={styles.input}
              placeholder={t('login.placeholderEmail')}
              placeholderTextColor={Theme.textPlaceholder}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!loading}
            />
            <SafeTextInput
              style={[styles.input, styles.inputLast]}
              placeholder={t('login.placeholderPassword')}
              placeholderTextColor={Theme.textPlaceholder}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              editable={!loading}
            />
            <Pressable
              style={[styles.btnPrimary, styles.btnBlue]}
              onPress={handleAccountLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.btnPrimaryText}>{t('login.submit')}</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  if (screen === 'phone') {
    return (
      <KeyboardAvoidingView
        style={styles.page}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.formSafeTop, { height: Math.max(24, insets.top - 28) }]} />
        <View style={styles.formNavBar}>
          <Pressable style={styles.formNavBack} onPress={() => setScreen('main')} hitSlop={12}>
            <Text style={styles.formNavBackIcon}>{'‹'}</Text>
          </Pressable>
          <View style={styles.formNavTitlePlaceholder} />
        </View>
        <ScrollView
          contentContainerStyle={styles.scrollContentForm}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formCard}>
            <Text style={styles.formTitleLeft}>{t('login.phoneLogin')}</Text>
            <View style={styles.phoneRowWrap}>
              <View style={[styles.codeRow, styles.codeRowInWrap]}>
                <Pressable
                  style={styles.phoneCodeSelector}
                  onPress={() => router.push('/phone-code')}
                >
                  <Text style={styles.phoneCodeText}>+{phoneCountry.code}</Text>
                  <Text style={styles.phoneCodeArrow}>∨</Text>
                </Pressable>
                <SafeTextInput
                  style={[styles.input, styles.inputFlex, styles.inputNoUnderline]}
                  placeholder={t('login.placeholderPhone')}
                placeholderTextColor={Theme.textPlaceholder}
                value={mobile}
                onChangeText={setMobile}
                keyboardType="phone-pad"
                editable={!loading}
                />
              </View>
            </View>
            <View style={styles.codeInputRow}>
              <SafeTextInput
                style={[styles.input, styles.inputInCodeRow]}
                placeholder={t('login.placeholderCode')}
                placeholderTextColor={Theme.textPlaceholder}
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                editable={!loading}
              />
              <Pressable
                style={[styles.codeBtnInline, codeTimer > 0 && styles.codeBtnDisabled]}
                onPress={handleGetCode}
                disabled={codeTimer > 0}
              >
                <Text style={styles.codeBtnText}>
                  {codeTimer > 0 ? t('login.codeCountdown', { count: codeTimer }) : t('login.getCode')}
                </Text>
              </Pressable>
            </View>
            <Pressable
              style={[styles.btnPrimary, styles.btnBlue]}
              onPress={handleSmsLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.btnPrimaryText}>{t('login.submit')}</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.langBar, { paddingTop: Math.max(insets.top, rpx(12)) }]}>
        <View style={styles.langBarSpacer} />
        <View style={styles.langDropdownWrap}>
          <Pressable onPress={toggleLangDropdown} style={styles.langBtn} hitSlop={12}>
            <Text style={styles.langBtnText}>{currentLocale}</Text>
            <IconFA
              name={langDropdownOpen ? 'chevron-up' : 'chevron-down'}
              size={rpx(18)}
              color={LOGIN_BLUE}
              style={styles.langBtnArrow}
            />
          </Pressable>
          {langDropdownOpen && (
            <View style={styles.langDropdownList}>
              {SUPPORTED_LOCALES.map((opt) => (
                <Pressable
                  key={opt.value}
                  style={[styles.langDropdownItem, currentLocale === opt.label && styles.langDropdownItemActive]}
                  onPress={() => handleSelectLocale(opt.value as LocaleCode)}
                >
                  <Text style={styles.langDropdownItemText}>{opt.label}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>
      <View style={styles.pageContent}>
        {langDropdownOpen && (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setLangDropdownOpen(false)}
            accessibilityLabel={t('login.selectLanguage')}
            accessibilityRole="button"
          />
        )}
        <View style={styles.main}>
        <View style={styles.headerTopSpacer} />
        <View style={styles.header}>
          <View style={[styles.logoWrap, { backgroundColor: LOGIN_BLUE }]}>
            <Text style={styles.logo}>{t('login.logoChar')}</Text>
          </View>
          <Text style={[styles.title, { color: LOGIN_BLUE }]}>{t('login.appName')}</Text>
        </View>

        <View style={styles.mainSpacer} />

        <View style={styles.actions}>
          <Pressable
            style={[styles.btnWechat, !agreed && styles.btnWechatDisabled]}
            onPress={handleWechatLogin}
          >
            <Text style={styles.btnWechatText}>{t('login.wechatLogin')}</Text>
          </Pressable>

          <View style={styles.otherRow}>
            <Pressable onPress={openEmail} style={styles.otherLink}>
              <Text style={styles.otherLinkText}>{t('login.emailLogin')}</Text>
            </Pressable>
            <View style={styles.otherDivider} />
            <Pressable onPress={openPhone} style={styles.otherLink}>
              <Text style={styles.otherLinkText}>{t('login.phoneLogin')}</Text>
            </Pressable>
          </View>
        </View>
        </View>

        <View style={styles.footer}>
          <View style={styles.footerSpacer} />
          <Pressable
            style={styles.checkWrap}
            onPress={() => setAgreed((a) => !a)}
          >
            <View style={[styles.checkbox, agreed && styles.checkboxChecked]}>
              {agreed && <Text style={styles.checkMark}>✓</Text>}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.agreementScrollContent}
              style={styles.agreementScroll}
            >
              <Text style={styles.agreementText}>
                {t('login.agreePrefix')}{' '}
                <Text style={styles.agreementLink} onPress={() => router.push('/agreement?type=software_agreement')}>
                  {t('agreement.software_agreement')}
                </Text>
                {t('login.and')}
                <Text style={styles.agreementLink} onPress={() => router.push('/agreement?type=privacy_policy')}>
                  {t('agreement.privacy_policy')}
                </Text>
              </Text>
            </ScrollView>
          </Pressable>
          <View style={styles.footerSpacer} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: rpx(48),
    paddingTop: rpx(60),
    paddingBottom: rpx(80),
  },
  langBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingBottom: rpx(8),
  },
  langBarSpacer: { flex: 1 },
  langDropdownWrap: {
    alignSelf: 'flex-end',
    position: 'relative',
    zIndex: 1,
  },
  langBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(16),
    gap: rpx(4),
  },
  langBtnText: {
    fontSize: rpx(26),
    color: LOGIN_BLUE,
  },
  langBtnArrow: {
    marginTop: -3,
  },
  langDropdownList: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: rpx(4),
    minWidth: rpx(200),
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(8),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Theme.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    overflow: 'hidden',
  },
  langDropdownItem: {
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(24),
  },
  langDropdownItemActive: {
    backgroundColor: 'rgba(64, 158, 255, 0.12)',
  },
  langDropdownItemText: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
  },
  pageContent: {
    flex: 1,
    position: 'relative',
  },
  main: {
    flex: 1,
    alignItems: 'center',
    paddingBottom: rpx(32),
  },
  headerTopSpacer: {
    flex: 1.15,
  },
  mainSpacer: {
    flex: 0.85,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: rpx(48),
  },
  scrollContentForm: {
    paddingTop: rpx(24),
    paddingBottom: rpx(48),
    paddingHorizontal: 0,
  },
  header: {
    alignItems: 'center',
    marginBottom: rpx(64),
  },
  logoWrap: {
    width: rpx(160),
    height: rpx(160),
    borderRadius: rpx(28),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(32),
  },
  logo: {
    fontSize: rpx(88),
    color: '#fff',
    fontWeight: 'bold',
  },
  title: {
    fontSize: rpx(44),
    fontWeight: '600',
  },
  actions: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: rpx(24),
  },
  btnWechat: {
    width: '100%',
    height: rpx(100),
    borderRadius: rpx(8),
    backgroundColor: LOGIN_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(40),
  },
  btnWechatDisabled: {
    opacity: 0.7,
  },
  btnWechatText: {
    fontSize: rpx(34),
    color: '#fff',
    fontWeight: '600',
  },
  otherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otherLink: {
    paddingVertical: rpx(14),
    paddingHorizontal: rpx(28),
  },
  otherLinkText: {
    fontSize: rpx(28),
    color: LOGIN_BLUE,
  },
  otherDivider: {
    width: 1,
    height: rpx(28),
    backgroundColor: Theme.border,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: rpx(4),
    paddingBottom: rpx(8),
  },
  footerSpacer: {
    flex: 1,
  },
  checkWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    paddingHorizontal: rpx(4),
  },
  agreementScroll: {
    maxWidth: rpx(480),
  },
  agreementScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: rpx(4),
  },
  checkbox: {
    width: rpx(36),
    height: rpx(36),
    borderRadius: rpx(18),
    borderWidth: 1,
    borderColor: Theme.border,
    marginRight: rpx(6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: LOGIN_BLUE,
    borderColor: LOGIN_BLUE,
  },
  checkMark: {
    color: '#fff',
    fontSize: rpx(24),
    fontWeight: 'bold',
  },
  agreementText: {
    fontSize: rpx(22),
    color: Theme.textSecondary,
    alignSelf: 'flex-start',
  },
  agreementLink: {
    color: Theme.textSecondary,
    textDecorationLine: 'underline',
  },
  formCard: {
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: rpx(32),
    paddingVertical: rpx(40),
  },
  formTitle: {
    fontSize: rpx(36),
    fontWeight: '600',
    color: Theme.textPrimary,
    marginBottom: rpx(32),
    textAlign: 'center',
  },
  formTitleLeft: {
    fontSize: rpx(44),
    fontWeight: '600',
    color: Theme.textPrimary,
    marginBottom: rpx(32),
    textAlign: 'left',
  },
  formSafeTop: {
    backgroundColor: Theme.bgWhite,
  },
  formNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: Theme.bgWhite,
    paddingLeft: 4,
    paddingRight: 12,
  },
  formNavBack: { width: 36, justifyContent: 'center', alignItems: 'flex-start', marginLeft: -4 },
  formNavBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  formNavTitlePlaceholder: { flex: 1 },
  input: {
    height: rpx(88),
    paddingHorizontal: 0,
    paddingVertical: rpx(16),
    fontSize: rpx(30),
    color: Theme.textPrimary,
    marginBottom: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    backgroundColor: 'transparent',
  },
  inputLast: {
    marginBottom: rpx(32),
  },
  inputFlex: {
    flex: 1,
    marginBottom: 0,
  },
  inputInCodeRow: {
    flex: 1,
    marginBottom: 0,
    borderBottomWidth: 0,
  },
  inputNoUnderline: {
    borderBottomWidth: 0,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: rpx(24),
    gap: rpx(16),
  },
  codeRowInWrap: {
    marginBottom: 0,
  },
  phoneRowWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    marginBottom: rpx(24),
  },
  codeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  phoneCodeSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    height: rpx(88),
    paddingHorizontal: 0,
    paddingRight: rpx(16),
    gap: rpx(8),
    backgroundColor: 'transparent',
  },
  phoneCodeText: {
    fontSize: rpx(30),
    color: Theme.textPrimary,
    fontWeight: '500',
  },
  phoneCodeArrow: {
    fontSize: rpx(20),
    color: Theme.textSecondary,
  },
  codeBtn: {
    paddingHorizontal: rpx(24),
    height: rpx(88),
    justifyContent: 'center',
  },
  codeBtnInline: {
    paddingVertical: rpx(16),
    paddingLeft: rpx(16),
    justifyContent: 'center',
  },
  codeBtnDisabled: {
    opacity: 0.6,
  },
  codeBtnText: {
    fontSize: rpx(28),
    color: LOGIN_BLUE,
  },
  btnPrimary: {
    height: rpx(88),
    borderRadius: rpx(8),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(24),
  },
  btnBlue: {
    backgroundColor: LOGIN_BLUE,
  },
  btnPrimaryText: {
    fontSize: rpx(32),
    color: '#fff',
    fontWeight: '600',
  },
  backLink: {
    alignSelf: 'center',
    paddingVertical: rpx(12),
  },
  backLinkText: {
    fontSize: rpx(28),
    color: Theme.textSecondary,
  },
});
