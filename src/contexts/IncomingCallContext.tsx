/**
 * IncomingCallContext — 来电统一调度，支持队列、会议中冲突、自动拒接
 * iOS/Android/鸿蒙 均支持
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import type { IncomingCallPayload } from '@/src/services/im/rocketChatRealtime';
import { getRcRealtimeClient } from '@/src/services/im/rocketChatRealtime';
import { rejectCall } from '@/src/services/im/imCall';
import { getAutoRejectWhenBusy } from '@/src/utils/autoRejectSetting';
import { getUserId } from '@/src/store/auth';
import { isLoggedIn } from '@/src/store/auth';
import { useRcRealtime } from '@/src/hooks/useRcRealtime';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { getHarmonyNavigationRef } from '@/src/platform/harmonyNavigationRef';

type IncomingCallContextValue = {
  queue: IncomingCallPayload[];
  current: IncomingCallPayload | null;
  dismissCurrent: () => void;
};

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

  const [queue, setQueue] = useState<IncomingCallPayload[]>([]);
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
        return [...prev, payload];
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
        return prev.filter((p) => p.callId !== msgCallId);
      });
    });
    return unsub;
  }, [isConnected, current?.conversationId]);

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
      push: () => getHarmonyNavigationRef()?.navigate?.('im-incoming-call' as never, {} as never),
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
