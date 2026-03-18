/**
 * 被踢出登录提示组件
 * 监听 SESSION_KICKED_EVENT，弹出 Alert 并跳转登录页
 */
import { useEffect } from 'react';
import { Alert, DeviceEventEmitter } from 'react-native';
import { SESSION_KICKED_EVENT, type KickedReason } from '@/src/utils/sessionMonitor';
import { useAppRouter } from '@/src/platform/useAppRouter';

export function SessionKickedListener() {
  const router = useAppRouter();

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(SESSION_KICKED_EVENT, (reason: KickedReason) => {
      const deviceInfo = reason?.deviceName
        ? `\n登录设备：${reason.deviceName}`
        : '';

      Alert.alert(
        '账号已在其他设备登录',
        `您的账号已在另一台设备上登录，当前设备已退出。${deviceInfo}\n\n如非本人操作，请立即修改密码。`,
        [
          {
            text: '重新登录',
            onPress: () => router.replace('/login' as never),
          },
        ],
        { cancelable: false }
      );
    });

    return () => sub.remove();
  }, [router]);

  return null;
}
