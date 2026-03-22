/**
 * 会话失效提示组件
 * 仅处理"被其他设备踢出"场景，token 自然过期由 api.ts 自动处理无需弹窗
 */
import { useEffect, useRef } from 'react';
import { Alert, DeviceEventEmitter } from 'react-native';
import {
  SESSION_KICKED_EVENT,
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

    return () => {
      kickedSub.remove();
    };
  }, []);

  return null;
}
