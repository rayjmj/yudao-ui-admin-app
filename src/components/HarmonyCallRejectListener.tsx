/**
 * 鸿蒙 SubWindow 通话：主叫等待时订阅 call_rejected/call_cancelled，
 * 收到后关闭 SubWindow（调用 endMeeting → closeMeeting）
 */
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { getRcRealtimeClient } from '@/src/services/im/rocketChatRealtime';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { useRcRealtime } from '@/src/hooks/useRcRealtime';

const isHarmony = (Platform.OS as string) === 'harmony';

export function HarmonyCallRejectListener() {
  const meeting = useMeetingContextOptional();
  const { client, isConnected, connectIfNeeded } = useRcRealtime();
  const harmonyActiveCall = meeting?.state?.harmonyActiveCall;

  useEffect(() => {
    if (!isHarmony || !harmonyActiveCall || !isConnected) return;
    connectIfNeeded();
    const { callId, conversationId } = harmonyActiveCall;
    const rc = getRcRealtimeClient();
    const unsub = rc.subscribeRoom(conversationId, (msg) => {
      const t = msg.t as string | undefined;
      if (t !== 'call_rejected' && t !== 'call_cancelled') return;
      const extra = msg.extra as Record<string, unknown> | undefined;
      const msgCallId = extra ? Number(extra.callId ?? 0) : 0;
      if (msgCallId !== callId) return;
      meeting?.endMeeting();
    });
    return unsub;
  }, [harmonyActiveCall, isConnected, connectIfNeeded, meeting]);

  return null;
}
