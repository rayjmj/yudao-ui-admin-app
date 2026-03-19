/**
 * IM 聊天室实时订阅 Hook：RC 消息、打字状态、来电
 */
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useRcRealtime } from '@/src/hooks/useRcRealtime';
import { getUserId } from '@/src/store/auth';
import {
  setCachedRoomMessages,
  setRoomMessagesMemory,
} from '@/src/services/im/imCache';
import { localDb, messageToDbRow } from '@/src/services/localDb';
import type { RcMessage } from '@/src/services/im/rocketChat';

export interface UseImRoomRealtimeParams {
  effectiveRoomId: string;
  type: string;
  input: string;
  setMessages: React.Dispatch<React.SetStateAction<RcMessage[]>>;
  nameMapRef: React.MutableRefObject<Record<string, string>>;
  router: { push: (opts: { pathname: string; params?: Record<string, string> }) => void };
}

export interface IncomingGroupCallData {
  callId: number;
  mode: 'audio' | 'video';
  callerName: string;
}

export interface UseImRoomRealtimeResult {
  client: ReturnType<typeof useRcRealtime>['client'];
  isConnected: boolean;
  typingUsername: string | null;
  setTypingUsername: React.Dispatch<React.SetStateAction<string | null>>;
  incomingGroupCallData: IncomingGroupCallData | null;
  setIncomingGroupCallData: React.Dispatch<React.SetStateAction<IncomingGroupCallData | null>>;
}

export function useImRoomRealtime({
  effectiveRoomId,
  type,
  input,
  setMessages,
  nameMapRef,
  router,
}: UseImRoomRealtimeParams): UseImRoomRealtimeResult {
  const { client, isConnected } = useRcRealtime();
  const [typingUsername, setTypingUsername] = useState<string | null>(null);
  const [incomingGroupCallData, setIncomingGroupCallData] = useState<IncomingGroupCallData | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 打字状态：输入时发送 typing，3 秒无输入发送 not typing
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new' || !isConnected) return;
    if (!input.trim()) {
      client.sendTyping(effectiveRoomId, false);
      return;
    }
    client.sendTyping(effectiveRoomId, true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      typingTimeoutRef.current = null;
      client.sendTyping(effectiveRoomId, false);
    }, 3000);
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    };
  }, [effectiveRoomId, isConnected, client, input]);

  // 订阅对方打字状态
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new' || !isConnected) return;
    const myUsername = `yu_${getUserId() ?? 0}`;
    const unsub = client.subscribeTyping(effectiveRoomId, (username, isTyping) => {
      if (username === myUsername) return;
      if (username.startsWith('yu_')) {
        const displayName = nameMapRef.current[username] || username;
        setTypingUsername(isTyping ? displayName : null);
      } else {
        setTypingUsername(isTyping ? username : null);
      }
    });
    return unsub;
  }, [effectiveRoomId, isConnected, client, nameMapRef]);

  // 订阅房间新消息（含 RC 推送的 call_ended/group_call_ended/call_started，与乐观更新合并去重）
  // 实时消息同时写入 LocalDb，保持本地数据库与服务端一致
  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new' || !isConnected) return;
    const unsub = client.subscribeRoom(effectiveRoomId, (msg) => {
      // 异步写入 LocalDb（不阻塞 UI 更新）
      localDb.upsertMessages([messageToDbRow(effectiveRoomId, msg)]).catch(() => {});

      setMessages((prev) => {
        if (prev.some((m) => m._id === msg._id)) return prev;
        const isCallEnded = msg.t === 'call_ended' || msg.t === 'group_call_ended';
        const isCallStarted = msg.t === 'call_started';
        const callId = Number(msg.extra?.callId ?? 0);
        let base = prev;
        if (isCallEnded && callId > 0) {
          const optIndex = prev.findIndex(
            (m) =>
              m._id?.startsWith?.('opt-') &&
              m.t === msg.t &&
              Number(m.extra?.callId) === callId
          );
          if (optIndex >= 0) base = prev.filter((_, i) => i !== optIndex);
        }
        if (isCallStarted && callId > 0) {
          const optIndex = base.findIndex(
            (m) =>
              m._id?.startsWith?.('opt-call-started-') &&
              m.t === 'call_started' &&
              Number(m.extra?.callId) === callId
          );
          if (optIndex >= 0) base = base.filter((_, i) => i !== optIndex);
        }
        const next = [msg, ...base];
        const roomType = type || 'd';
        setRoomMessagesMemory(effectiveRoomId, roomType, next);
        setCachedRoomMessages(effectiveRoomId, roomType, next);
        return next;
      });
    });
    return unsub;
  }, [effectiveRoomId, isConnected, client, setMessages, type]);

  // 群通话来电：监听 realtime incoming call 信号
  useEffect(() => {
    if (!isConnected) return;
    const myUserId = getUserId();
    const unsub = client.onIncomingCall((payload) => {
      if (payload.callerId === myUserId) return;
      if (!payload.isGroupCall) {
        if ((Platform.OS as string) === 'harmony') {
          router.push({
            pathname: '/im/incoming-call',
            params: {
              callId: String(payload.callId),
              callerName: payload.callerName,
              callerId: String(payload.callerId),
              mode: payload.mode,
              conversationId: payload.conversationId,
            },
          });
        }
        return;
      }
      if (payload.conversationId !== effectiveRoomId) return;
      setIncomingGroupCallData({
        callId: payload.callId,
        mode: payload.mode,
        callerName: payload.callerName,
      });
    });
    return unsub;
  }, [isConnected, client, effectiveRoomId, router]);

  return {
    client,
    isConnected,
    typingUsername,
    setTypingUsername,
    incomingGroupCallData,
    setIncomingGroupCallData,
  };
}
