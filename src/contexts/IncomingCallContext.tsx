/**
 * IncomingCallContext — 来电统一调度，支持队列、会议中冲突、自动拒接
 * iOS/Android/鸿蒙 均支持
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import type { IncomingCallPayload } from '@/src/services/im/rocketChatRealtime';
import { getRcRealtimeClient } from '@/src/services/im/rocketChatRealtime';
import { rejectCall, fetchPendingCalls } from '@/src/services/im/imCall';
import { getAutoRejectWhenBusy } from '@/src/utils/autoRejectSetting';
import { getUserId , isLoggedIn } from '@/src/store/auth';
import { useRcRealtime } from '@/src/hooks/useRcRealtime';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { getHarmonyNavigationRef } from '@/src/platform/harmonyNavigationRef';
import {
  isCallKitAvailable,
  displayIncomingCall,
  endCallKitCall,
  registerCallKitListeners,
} from '@/src/services/callKit';
import {
  isJPushAvailable,
  showIncomingCallNotification,
  dismissIncomingCallNotification,
} from '@/src/services/harmonyJPush';
import {
  showAndroidIncomingCallNotification,
  dismissAndroidIncomingCallNotification,
} from '@/src/services/androidIncomingCall';

type IncomingCallContextValue = {
  queue: IncomingCallPayload[];
  current: IncomingCallPayload | null;
  dismissCurrent: () => void;
};

type IncomingCallWithTimestamp = IncomingCallPayload & { receivedAt: number };

const IncomingCallContext = createContext<IncomingCallContextValue | null>(null);

export function useIncomingCallContext() {
  const ctx = useContext(IncomingCallContext);
  return ctx;
}

const isHarmony = (Platform.OS as string) === 'harmony';

type RouterLike = { push: (path: string) => void; back: () => void };

function IncomingCallProviderInner({
  children,
  router,
}: {
  children: React.ReactNode;
  router: RouterLike;
}) {
  const meetingCtx = useMeetingContextOptional();
  const { client, isConnected, connectIfNeeded } = useRcRealtime();

  const [queue, setQueue] = useState<IncomingCallWithTimestamp[]>([]);
  const current = queue[0] ?? null;
  const hadCurrentRef = useRef(false);

  const dismissCurrent = useCallback(() => {
    setQueue((prev) => prev.slice(1));
  }, []);

  // 路由：首次有 current 时 push，队列清空时 back
  useEffect(() => {
    if (current) {
      if (!hadCurrentRef.current) {
        hadCurrentRef.current = true;
        router.push('/im/incoming-call');
      }
    } else if (hadCurrentRef.current) {
      hadCurrentRef.current = false;
      router.back();
    }
  }, [current, router]);

  // 订阅 onIncomingCall（iOS/Android/鸿蒙 均订阅）
  useEffect(() => {
    if (!isLoggedIn()) return;
    connectIfNeeded();
    if (!isConnected) return;

    const myUserId = getUserId();
    const unsub = client.onIncomingCall(async (payload: IncomingCallPayload) => {
      if (payload.isGroupCall) return;
      if (payload.callId <= 0) return;
      if (payload.callerId === myUserId) return;

      const hasActiveMeeting = meetingCtx?.state?.active ?? false;
      const autoReject = await getAutoRejectWhenBusy();
      if (hasActiveMeeting && autoReject) {
        rejectCall(payload.callId, 'busy').catch(() => {});
        return;
      }

      setQueue((prev) => {
        if (prev.some((p) => p.callId === payload.callId)) return prev;
        // CallKit：显示系统来电 UI（iOS）
        if (isCallKitAvailable()) {
          displayIncomingCall(payload.callId, payload.callerName ?? '', payload.mode === 'video');
        }
        // Android：全屏来电通知
        if (Platform.OS === 'android') {
          showAndroidIncomingCallNotification(
            payload.callId,
            payload.callerName ?? '',
            (payload.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video'
          );
        }
        // 鸿蒙：通过 JPush 本地通知显示来电（后台/锁屏可见）
        if (isHarmony && isJPushAvailable()) {
          showIncomingCallNotification(
            payload.callId,
            payload.callerName ?? '',
            (payload.mode === 'video' ? 'video' : 'audio') as 'audio' | 'video'
          );
        }
        return [...prev, { ...payload, receivedAt: Date.now() }];
      });
    });
    return unsub;
  }, [client, isConnected, connectIfNeeded, meetingCtx?.state?.active]);

  // 订阅 call_rejected / call_cancelled，收到后从队列移除对应 callId
  useEffect(() => {
    if (!isConnected || !current?.conversationId) return;
    const client = getRcRealtimeClient();
    const unsub = client.subscribeRoom(current.conversationId, (msg) => {
      const t = msg.t as string | undefined;
      if (t !== 'call_rejected' && t !== 'call_cancelled') return;
      const extra = msg.extra as Record<string, unknown> | undefined;
      const msgCallId = extra ? Number(extra.callId ?? 0) : 0;
      if (msgCallId <= 0) return;
      setQueue((prev) => {
        if (!prev.some((p) => p.callId === msgCallId)) return prev;
        endCallKitCall(msgCallId);
        dismissIncomingCallNotification(msgCallId);
        dismissAndroidIncomingCallNotification(msgCallId);
        return prev.filter((p) => p.callId !== msgCallId);
      });
    });
    return unsub;
  }, [isConnected, current?.conversationId]);

  // WebSocket 断开时轮询降级：每 5 秒拉取待接来电
  useEffect(() => {
    if (isConnected) return;
    if (!isLoggedIn()) return;
    const timer = setInterval(async () => {
      if (!isLoggedIn()) return;
      const calls = await fetchPendingCalls();
      if (calls.length === 0) return;
      setQueue((prev) => {
        let updated = prev;
        for (const c of calls) {
          if (c.callId <= 0) continue;
          if (updated.some((p) => p.callId === c.callId)) continue;
          const payload: IncomingCallWithTimestamp = {
            callId: c.callId,
            roomName: c.roomName,
            mode: c.mode === 'video' ? 'video' : 'audio',
            callerName: c.callerName,
            callerId: c.callerId,
            conversationId: c.conversationId,
            receivedAt: Date.now(),
          };
          updated = [...updated, payload];
        }
        return updated;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [isConnected]);

  // 来电队列超时清理：60 秒后自动移除（同步清除 CallKit UI）
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setQueue((prev) => {
        const expired = prev.filter((p) => now - p.receivedAt >= 60000);
        expired.forEach((p) => {
          endCallKitCall(p.callId);
          dismissIncomingCallNotification(p.callId);
          dismissAndroidIncomingCallNotification(p.callId);
        });
        return prev.filter((p) => now - p.receivedAt < 60000);
      });
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  // CallKit 事件监听：用户在系统 UI 点击接听/拒绝
  useEffect(() => {
    if (!isCallKitAvailable()) return;
    const cleanup = registerCallKitListeners({
      onAnswerCall: (callId) => {
        // 系统 UI 接听 → 确保该来电在队列首位，然后触发应用内接听流程
        setQueue((prev) => {
          const idx = prev.findIndex((p) => p.callId === callId);
          if (idx <= 0) return prev; // 已在首位或不存在
          const item = prev[idx];
          return [item, ...prev.filter((_, i) => i !== idx)];
        });
      },
      onEndCall: (callId) => {
        // 系统 UI 拒绝/挂断
        rejectCall(callId, 'declined').catch(() => {});
        setQueue((prev) => prev.filter((p) => p.callId !== callId));
      },
    });
    return cleanup;
  }, []);

  const value: IncomingCallContextValue = {
    queue,
    current,
    dismissCurrent,
  };

  return (
    <IncomingCallContext.Provider value={value}>
      {children}
    </IncomingCallContext.Provider>
  );
}

export function IncomingCallProvider({ children }: { children: React.ReactNode }) {
  const harmonyRouter = useMemo<RouterLike>(
    () => ({
      push: () => (getHarmonyNavigationRef() as any)?.navigate?.('im-incoming-call', {}),
      back: () => getHarmonyNavigationRef()?.goBack?.(),
    }),
    []
  );
  if (isHarmony) {
    return <IncomingCallProviderInner router={harmonyRouter}>{children}</IncomingCallProviderInner>;
  }
  const ExpoRouterProvider = () => {
    const router = useRouter();
    return <IncomingCallProviderInner router={router}>{children}</IncomingCallProviderInner>;
  };
  return <ExpoRouterProvider />;
}
