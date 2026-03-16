import { useEffect, useState } from 'react';
import { getErrorMessage } from '@/src/utils/logger';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ExpoLinking from 'expo-linking';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { Theme } from '@/constants/theme';
import {
  callbackDataEaseLogin,
  consumeLatestDataEaseAuthorizeNonce,
  consumeLatestDataEaseAuthorizeState,
  setLatestDataEaseAuthorizeNonce,
  setLatestDataEaseAuthorizeState,
} from '@/src/services/dataease';
import { saveAuth } from '@/src/store/auth';
import { getUserProfile } from '@/src/services/user';
import { setCachedUserProfile } from '@/src/store/userProfile';

export default function BiCallbackScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const params = useAppLocalSearchParams<{ code?: string; state?: string; nonce?: string; error?: string; error_description?: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const doLogin = async () => {
      const callbackError = params.error_description || params.error;
      if (callbackError) {
        throw new Error(String(callbackError));
      }
      const code = typeof params.code === 'string' ? params.code : '';
      const state = typeof params.state === 'string' ? params.state : '';
      if (!code || !state) {
        throw new Error(t('biCallback.paramMissing'));
      }
      const expectedState = consumeLatestDataEaseAuthorizeState();
      const expectedNonce = consumeLatestDataEaseAuthorizeNonce();
      const nonceFromQuery = typeof params.nonce === 'string' ? params.nonce : '';
      const nonce = expectedNonce || nonceFromQuery;
      // Enforce state validation: reject if no expected state (prevents bypass when null)
      if (!expectedState || expectedState !== state) {
        throw new Error(t('biCallback.stateInvalid'));
      }
      if (!nonce) {
        throw new Error(t('biCallback.nonceMissing'));
      }
      if (expectedNonce && expectedNonce !== nonce) {
        throw new Error(t('biCallback.nonceInvalid'));
      }
      const redirectUri = ExpoLinking.createURL('bi-callback');
      const resp = await callbackDataEaseLogin({ code, state, nonce, redirectUri });
      if (!resp?.accessToken) {
        throw new Error(t('biCallback.noAccessToken'));
      }
      await saveAuth({
        accessToken: resp.accessToken,
        refreshToken: resp.refreshToken ?? '',
        tenantId: resp.tenantId,
        userId: resp.userId,
      });
      try {
        const profile = await getUserProfile();
        await setCachedUserProfile(profile);
      } catch {
        // 资料获取失败不阻断 BI 进入
      }
      router.replace('/(tabs)/bi');
    };
    doLogin()
      .catch((e: any) => {
        setError(getErrorMessage(e) || t('biCallback.callbackFailed'));
        setLatestDataEaseAuthorizeState(null);
        setLatestDataEaseAuthorizeNonce(null);
      })
      .finally(() => setLoading(false));
  }, [params.code, params.error, params.error_description, params.nonce, params.state, router, t]);

  const retry = () => {
    setError(null);
    setLoading(true);
    router.replace('/(tabs)/bi');
  };

  return (
    <View style={styles.container}>
      {loading ? (
        <>
          <ActivityIndicator size="large" color={Theme.primary} />
          <Text style={styles.text}>{t('biCallback.verifying')}</Text>
        </>
      ) : error ? (
        <>
          <Text style={styles.title}>{t('biCallback.loginFailed')}</Text>
          <Text style={styles.text}>{error}</Text>
          <Pressable style={styles.retryBtn} onPress={retry}>
            <Text style={styles.retryText}>{t('biCallback.retryButton')}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={Theme.primary} />
          <Text style={styles.text}>{t('biCallback.returning')}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.bgPage,
  },
  text: {
    marginTop: 10,
    fontSize: 14,
    color: Theme.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 16,
    color: Theme.textPrimary,
    fontWeight: '600',
  },
  retryBtn: {
    marginTop: 14,
    backgroundColor: Theme.primary,
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
