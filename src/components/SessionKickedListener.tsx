/**
 * 会话失效提示组件
 * 在 app 内弹窗提示，用户点确定后才清理登录态并跳转登录页
 */
import { useEffect, useRef } from 'react';
import { Alert, DeviceEventEmitter } from 'react-native';
import {
  SESSION_KICKED_EVENT,
  SESSION_EXPIRED_EVENT,
  confirmSessionEnd,
  type KickedReason,
} from '@/src/utils/sessionMonitor';
import { useTranslation } from 'react-i18next';

export function SessionKickedListener() {
  const { t } = useTranslation();
  const tRef = useRef(t);
  const alertShownRef = useRef(false);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    const onConfirm = () => {
      alertShownRef.current = false;
      confirmSessionEnd();
    };

    const kickedSub = DeviceEventEmitter.addListener(
      SESSION_KICKED_EVENT,
      (_reason: KickedReason) => {
        if (alertShownRef.current) return;
        alertShownRef.current = true;
        const tr = tRef.current;
        Alert.alert(
          tr('session.kickedTitle'),
          `${tr('session.kickedBody')}\n\n${tr('session.kickedHint')}`,
          [{ text: tr('common.confirm'), onPress: onConfirm }],
          { cancelable: false },
        );
      },
    );

    const expiredSub = DeviceEventEmitter.addListener(SESSION_EXPIRED_EVENT, () => {
      if (alertShownRef.current) return;
      alertShownRef.current = true;
      const tr = tRef.current;
      Alert.alert(
        tr('session.expiredTitle'),
        tr('session.expiredBody'),
        [{ text: tr('common.confirm'), onPress: onConfirm }],
        { cancelable: false },
      );
    });

    return () => {
      kickedSub.remove();
      expiredSub.remove();
    };
  }, []);

  return null;
}
