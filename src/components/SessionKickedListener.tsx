/**
 * 会话失效提示组件
 * 监听两种事件：
 * - SESSION_KICKED_EVENT：被其他设备踢出（专用提示 + 修改密码建议）
 * - SESSION_EXPIRED_EVENT：登录过期（通用提示）
 */
import { useEffect, useRef } from 'react';
import { Alert, DeviceEventEmitter } from 'react-native';
import {
  SESSION_KICKED_EVENT,
  SESSION_EXPIRED_EVENT,
  type KickedReason,
} from '@/src/utils/sessionMonitor';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useTranslation } from 'react-i18next';

export function SessionKickedListener() {
  const router = useAppRouter();
  const { t } = useTranslation();
  const alertShownRef = useRef(false);

  useEffect(() => {
    const goLogin = () => {
      alertShownRef.current = false;
      router.replace('/login' as never);
    };

    const kickedSub = DeviceEventEmitter.addListener(
      SESSION_KICKED_EVENT,
      (reason: KickedReason) => {
        if (alertShownRef.current) return;
        alertShownRef.current = true;
        const deviceInfo = reason?.deviceName
          ? `\n${t('session.loginDevice', { device: reason.deviceName })}`
          : '';
        Alert.alert(
          t('session.kickedTitle'),
          `${t('session.kickedBody')}${deviceInfo}\n\n${t('session.kickedHint')}`,
          [{ text: t('session.reLogin'), onPress: goLogin }],
          { cancelable: false },
        );
      },
    );

    const expiredSub = DeviceEventEmitter.addListener(SESSION_EXPIRED_EVENT, () => {
      if (alertShownRef.current) return;
      alertShownRef.current = true;
      Alert.alert(
        t('session.expiredTitle'),
        t('session.expiredBody'),
        [{ text: t('session.reLogin'), onPress: goLogin }],
        { cancelable: false },
      );
    });

    return () => {
      kickedSub.remove();
      expiredSub.remove();
    };
  }, [router, t]);

  return null;
}
