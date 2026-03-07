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
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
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
import { getImInit, updateTokenFromInit } from '@/src/services/im/rocketChat';
import * as ExpoLinking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';

const LOGIN_BLUE = '#409EFF';

type Screen = 'main' | 'email' | 'phone';

export default function LoginScreen() {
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
      Alert.alert('微信登录失败', authError);
      return;
    }
    if (!code || !state) {
      Alert.alert('微信登录失败', '回调参数缺失，请重试');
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
        registerForPushNotificationsAsync();
        router.replace('/(tabs)');
      } catch (e) {
        Alert.alert('微信登录失败', e instanceof Error ? e.message : '请稍后重试');
      } finally {
        setLoading(false);
      }
    };
    doSocialLogin().catch(() => undefined);
  }, [params.code, params.error, params.error_description, params.state, router]);

  const requireAgreed = () => {
    if (!agreed) {
      Alert.alert('提示', '请先阅读并同意《软件许可及服务协议》和《隐私政策》');
      return false;
    }
    return true;
  };

  const handleAccountLogin = async () => {
    const u = email.trim();
    if (!u) {
      Alert.alert('提示', '请输入邮箱/账号');
      return;
    }
    if (!password) {
      Alert.alert('提示', '请输入密码');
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
      registerForPushNotificationsAsync();
      router.replace('/(tabs)');
    } catch (e) {
      const raw = e instanceof Error ? e.message : '登录失败';
      const msg =
        raw === 'Network request failed'
          ? '无法连接后台，请确认网络与后台地址配置'
          : raw;
      Alert.alert('登录失败', msg);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const fullMobile = () => (phoneCountry.code + mobile.trim()).replace(/\D/g, '');

  const handleGetCode = async () => {
    const m = mobile.trim();
    if (!m) {
      Alert.alert('提示', '请输入手机号');
      return;
    }
    if (codeTimer > 0) return;
    try {
      await sendSmsCode(fullMobile(), 21);
      Alert.alert('提示', '验证码已发送');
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
      Alert.alert('发送失败', e instanceof Error ? e.message : '请稍后重试');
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
      Alert.alert('提示', '请输入手机号');
      return;
    }
    if (!code.trim()) {
      Alert.alert('提示', '请输入验证码');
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
      registerForPushNotificationsAsync();
      router.replace('/(tabs)');
    } catch (e) {
      Alert.alert('登录失败', e instanceof Error ? e.message : '请检查验证码');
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
      Alert.alert('微信登录', e instanceof Error ? e.message : '暂时无法发起授权');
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
            <Text style={styles.formTitleLeft}>邮箱登录</Text>
            <SafeTextInput
              style={styles.input}
              placeholder="请输入邮箱/账号"
              placeholderTextColor={Theme.textPlaceholder}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!loading}
            />
            <SafeTextInput
              style={[styles.input, styles.inputLast]}
              placeholder="请输入密码"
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
                <Text style={styles.btnPrimaryText}>登录</Text>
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
            <Text style={styles.formTitleLeft}>手机号登录</Text>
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
                  placeholder="请输入手机号"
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
                placeholder="请输入验证码"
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
                  {codeTimer > 0 ? `${codeTimer}秒` : '获取验证码'}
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
                <Text style={styles.btnPrimaryText}>登录</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={styles.page}>
      <View style={styles.main}>
        <View style={styles.headerTopSpacer} />
        <View style={styles.header}>
          <View style={[styles.logoWrap, { backgroundColor: LOGIN_BLUE }]}>
            <Text style={styles.logo}>企</Text>
          </View>
          <Text style={[styles.title, { color: LOGIN_BLUE }]}>芋道 App</Text>
        </View>

        <View style={styles.mainSpacer} />

        <View style={styles.actions}>
          <Pressable
            style={[styles.btnWechat, !agreed && styles.btnWechatDisabled]}
            onPress={handleWechatLogin}
          >
            <Text style={styles.btnWechatText}>微信登录</Text>
          </Pressable>

          <View style={styles.otherRow}>
            <Pressable onPress={openEmail} style={styles.otherLink}>
              <Text style={styles.otherLinkText}>邮箱登录</Text>
            </Pressable>
            <View style={styles.otherDivider} />
            <Pressable onPress={openPhone} style={styles.otherLink}>
              <Text style={styles.otherLinkText}>手机号登录</Text>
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
              已阅读并同意{' '}
              <Text style={styles.agreementLink} onPress={() => router.push('/agreement?type=software_agreement')}>
                软件许可及服务协议
              </Text>
              {' '}和{' '}
              <Text style={styles.agreementLink} onPress={() => router.push('/agreement?type=privacy_policy')}>
                隐私政策
              </Text>
            </Text>
          </ScrollView>
        </Pressable>
        <View style={styles.footerSpacer} />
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
