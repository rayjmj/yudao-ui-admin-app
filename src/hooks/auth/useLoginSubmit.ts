import React, { useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as ExpoLinking from 'expo-linking';
import { Linking } from 'react-native';
import {
  login,
  getSocialAuthRedirectUrl,
  sendSmsCode,
  SOCIAL_TYPE_WECHAT_OPEN,
  socialLogin,
  smsLogin,
} from '@/src/services/auth';
import { saveAuth } from '@/src/store/auth';
import { setCachedUserProfile } from '@/src/store/userProfile';
import { getUserProfile } from '@/src/services/user';
import { registerForPushNotificationsAsync } from '@/src/utils/notificationSetup';
import { getPushPreferences } from '@/src/utils/pushPreferences';
import { getImInit, updateTokenFromInit } from '@/src/services/im/rocketChat';
import { formatFullMobile } from '@/src/features/auth/loginUtils';
import { CODE_COOLDOWN_SECONDS } from '@/src/features/auth/loginConstants';
import type { UseLoginFormReturn } from './useLoginForm';

import { getDeviceInfo } from '@/src/utils/deviceId';
import { startSessionMonitor } from '@/src/utils/sessionMonitor';

async function postLoginSuccess(replace: (path: string) => void) {
  try {
    const profile = await getUserProfile();
    await setCachedUserProfile(profile);
  } catch {
    // 忽略用户信息拉取失败，不阻塞登录流程
  }
  try {
    const init = await Promise.race([
      getImInit(),
      new Promise<null>((r) => setTimeout(() => r(null), 2500)),
    ]);
    if (init?.token) updateTokenFromInit(init);
  } catch {
    // 忽略 IM 初始化失败，进入消息页后可重试
  }
  getPushPreferences().catch(() => {});
  registerForPushNotificationsAsync();
  replace('/(tabs)');
}

export function useLoginSubmit(
  form: UseLoginFormReturn,
  loading: boolean,
  setLoading: React.Dispatch<React.SetStateAction<boolean>>
) {
  const params = useLocalSearchParams<{ code?: string; state?: string; error?: string; error_description?: string }>();
  const socialCallbackHandledRef = useRef<string | null>(null);

  useEffect(() => {
    const code = typeof params.code === 'string' ? params.code : '';
    const state = typeof params.state === 'string' ? params.state : '';
    const authError =
      typeof params.error_description === 'string'
        ? params.error_description
        : typeof params.error === 'string'
          ? params.error
          : '';
    const callbackKey = `${code}|${state}|${authError}`;
    if (socialCallbackHandledRef.current === callbackKey) return;
    if (!code && !authError) return;
    socialCallbackHandledRef.current = callbackKey;
    if (authError) {
      Alert.alert(form.t('login.wechatFailed'), authError);
      return;
    }
    if (!code || !state) {
      Alert.alert(form.t('login.wechatFailed'), form.t('login.wechatCallbackMissing'));
      return;
    }
    const doSocialLogin = async () => {
      setLoading(true);
      try {
        const deviceInfo = await getDeviceInfo();
        const res = await socialLogin(SOCIAL_TYPE_WECHAT_OPEN, code, state,
          deviceInfo.deviceId, deviceInfo.deviceName, deviceInfo.deviceType);
        await saveAuth({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          tenantId: res.tenantId,
          userId: res.userId,
        });
        startSessionMonitor();
        await postLoginSuccess((path) => form.router.replace(path));
      } catch (e) {
        Alert.alert(
          form.t('login.wechatFailed'),
          e instanceof Error ? e.message : form.t('common.retryLater')
        );
      } finally {
        setLoading(false);
      }
    };
    doSocialLogin().catch(() => undefined);
  }, [params.code, params.error, params.error_description, params.state]);

  const handleAccountLogin = async () => {
    const u = form.email.trim();
    if (!u) {
      Alert.alert(form.t('settings.tip'), form.t('login.enterEmail'));
      return;
    }
    if (!form.password) {
      Alert.alert(form.t('settings.tip'), form.t('login.enterPassword'));
      return;
    }
    if (form.submittingRef.current) return;
    form.submittingRef.current = true;
    setLoading(true);
    try {
      const deviceInfo = await getDeviceInfo();
      const res = await login({ username: u, password: form.password, ...deviceInfo });
      await saveAuth({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        tenantId: res.tenantId,
        userId: res.userId,
      });
      startSessionMonitor();
      await postLoginSuccess((path) => form.router.replace(path));
    } catch (e) {
      const raw = e instanceof Error ? e.message : form.t('login.failed');
      const msg = raw === 'Network request failed' ? form.t('login.networkError') : raw;
      Alert.alert(form.t('login.failed'), msg);
    } finally {
      form.submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleGetCode = async () => {
    const m = form.mobile.trim();
    if (!m) {
      Alert.alert(form.t('settings.tip'), form.t('login.enterMobile'));
      return;
    }
    if (form.codeTimer > 0) return;
    try {
      await sendSmsCode(formatFullMobile(form.phoneCountry, form.mobile), 21);
      Alert.alert(form.t('settings.tip'), form.t('login.codeSent'));
      form.setCodeTimer(CODE_COOLDOWN_SECONDS);
      if (form.codeTimerRef.current) clearInterval(form.codeTimerRef.current);
      form.codeTimerRef.current = setInterval(() => {
        form.setCodeTimer((c) => {
          if (c <= 1 && form.codeTimerRef.current) {
            clearInterval(form.codeTimerRef.current);
            form.codeTimerRef.current = null;
          }
          return c - 1;
        });
      }, 1000);
    } catch (e) {
      Alert.alert(
        form.t('login.sendFailed'),
        e instanceof Error ? e.message : form.t('common.retryLater')
      );
      form.setCodeTimer(0);
      if (form.codeTimerRef.current) {
        clearInterval(form.codeTimerRef.current);
        form.codeTimerRef.current = null;
      }
    }
  };

  const handleSmsLogin = async () => {
    const m = form.mobile.trim();
    if (!m) {
      Alert.alert(form.t('settings.tip'), form.t('login.enterMobile'));
      return;
    }
    if (!form.code.trim()) {
      Alert.alert(form.t('settings.tip'), form.t('login.enterCode'));
      return;
    }
    const mobileStr = formatFullMobile(form.phoneCountry, form.mobile);
    if (form.submittingRef.current) return;
    form.submittingRef.current = true;
    setLoading(true);
    try {
      const deviceInfo = await getDeviceInfo();
      const res = await smsLogin({ mobile: mobileStr, code: form.code.trim(), ...deviceInfo });
      await saveAuth({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        tenantId: res.tenantId,
        userId: res.userId,
      });
      startSessionMonitor();
      await postLoginSuccess((path) => form.router.replace(path));
    } catch (e) {
      Alert.alert(
        form.t('login.failed'),
        e instanceof Error ? e.message : form.t('login.checkCode')
      );
    } finally {
      form.submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleWechatLogin = async () => {
    const check = form.requireAgreed();
    if (!check.ok) {
      Alert.alert(form.t('settings.tip'), check.message);
      return;
    }
    if (form.submittingRef.current) return;
    form.submittingRef.current = true;
    setLoading(true);
    try {
      const redirectUri = ExpoLinking.createURL('login');
      const authorizeUrl = await getSocialAuthRedirectUrl(SOCIAL_TYPE_WECHAT_OPEN, redirectUri);
      await Linking.openURL(authorizeUrl);
    } catch (e) {
      Alert.alert(
        form.t('login.wechatLogin'),
        e instanceof Error ? e.message : form.t('login.wechatUnavailable')
      );
    } finally {
      form.submittingRef.current = false;
      setLoading(false);
    }
  };

  const openEmail = () => {
    const check = form.requireAgreed();
    if (!check.ok) {
      Alert.alert(form.t('settings.tip'), check.message);
      return;
    }
    form.setScreen('email');
  };

  const openPhone = () => {
    const check = form.requireAgreed();
    if (!check.ok) {
      Alert.alert(form.t('settings.tip'), check.message);
      return;
    }
    form.setScreen('phone');
  };

  return {
    handleAccountLogin,
    handleGetCode,
    handleSmsLogin,
    handleWechatLogin,
    openEmail,
    openPhone,
  };
}
