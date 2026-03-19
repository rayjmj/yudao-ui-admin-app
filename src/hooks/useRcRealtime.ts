/**
 * Rocket.Chat 实时连接 Hook
 * 在有 RC Token 时建立 WebSocket，供消息列表与聊天室订阅
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { getRcToken } from '@/src/services/im/rocketChat';
import { getUserId } from '@/src/store/auth';
import { getRcRealtimeClient } from '@/src/services/im/rocketChatRealtime';

export function useRcRealtime() {
  const client = getRcRealtimeClient();
  const connectingRef = useRef(false);
  const [isConnected, setIsConnected] = useState(false);

  const connectIfNeeded = useCallback(async () => {
    if (connectingRef.current || client.isConnected) return;
    const token = await getRcToken();
    if (!token) return;
    connectingRef.current = true;
    try {
      const uid = getUserId();
      await client.connect({
        serverUrl: token.serverUrl,
        authToken: token.authToken,
        userId: token.userId,
        username: uid != null ? `yu_${uid}` : undefined,
      });
      setIsConnected(true);
    } catch {
      // 连接失败 → 触发 session 检查（可能是 yudao token 被踢导致 RC token 获取失败）
      import('@/src/utils/sessionMonitor')
        .then((m) => m.triggerImmediateCheck())
        .catch(() => {});
    } finally {
      connectingRef.current = false;
    }
  }, [client]);

  useEffect(() => {
    connectIfNeeded();
  }, [connectIfNeeded]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        connectIfNeeded();
        if (client.isConnected) setIsConnected(true);
      }
    });
    return () => sub.remove();
  }, [connectIfNeeded, client]);

  return { client, isConnected, connectIfNeeded };
}
