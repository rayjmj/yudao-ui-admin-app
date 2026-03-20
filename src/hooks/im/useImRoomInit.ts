import { useEffect, useCallback, useRef } from 'react';
import { Keyboard, Platform, DeviceEventEmitter } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {
  markRoomRead,
  getRcToken,
  getGroupDisplayNames,
  getGroupMembers,
} from '@/src/services/im/rocketChat';
import { getMeetingsByConversationRid } from '@/src/services/meeting/online';
import { getSimpleUserList } from '@/src/services/systemUser';
import { processSendQueue } from '@/src/utils/imSendQueue';
import { setCachedRoomMessages, setRoomMessagesMemory } from '@/src/services/im/imCache';
import { saveRecentSent } from '@/src/utils/imRecentSent';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';

export interface UseImRoomInitParams {
  roomId: string | undefined;
  type: string;
  effectiveRoomId: string;
  isNewChat: boolean;
  setLoading: (v: boolean) => void;
  setReadReceiptMap: (v: Record<string, boolean>) => void;
  loadHistory: () => void;
  lastLoadHistoryAtRef: React.MutableRefObject<number>;
  setMessages: React.Dispatch<React.SetStateAction<import('@/src/services/im/rocketChat').RcMessage[]>>;
  setIsOnline: (v: boolean) => void;
  setMeetings: React.Dispatch<React.SetStateAction<import('@/src/services/meeting/online').MeetingResp[]>>;
  setGroupMemberNames: (v: string[]) => void;
  setShowPanel: (v: boolean) => void;
  setShowEmojiPanel: (v: boolean) => void;
  setHeaderName: (v: React.SetStateAction<string>) => void;
  setCurrentRcUserId: (v: string) => void;
  avatarMapRef: React.MutableRefObject<Record<string, string>>;
  nameMapRef: React.MutableRefObject<Record<string, string>>;
  name?: string;
}

export function useImRoomInit(params: UseImRoomInitParams) {
  const {
    roomId,
    type,
    effectiveRoomId,
    isNewChat,
    setLoading,
    setReadReceiptMap,
    loadHistory,
    lastLoadHistoryAtRef,
    setMessages,
    setIsOnline,
    setMeetings,
    setGroupMemberNames,
    setShowPanel,
    setShowEmojiPanel,
    setHeaderName,
    setCurrentRcUserId,
    avatarMapRef,
    nameMapRef,
    name,
  } = params;

  const lastFocusedRoomRef = useRef<string | null>(null);
  const HISTORY_FOCUS_THROTTLE_MS = 60 * 1000;

  useAppFocusEffect(
    useCallback(() => {
      if (type === 'p' && roomId) {
        getGroupDisplayNames([roomId]).then((map) => {
          if (map[roomId]) setHeaderName(map[roomId]);
        });
      } else if (name) setHeaderName(name);
    }, [type, roomId, name, setHeaderName])
  );

  useEffect(() => {
    getRcToken().then((tok) => {
      if (tok) setCurrentRcUserId(tok.userId);
    });
    getSimpleUserList()
      .then((users) => {
        const avatarMap: Record<string, string> = {};
        const nm: Record<string, string> = {};
        for (const u of users) {
          if (u.avatar) avatarMap['yu_' + u.id] = u.avatar;
          nm['yu_' + u.id] = u.nickname || u.username || String(u.id);
        }
        avatarMapRef.current = avatarMap;
        nameMapRef.current = nm;
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (roomId && roomId !== 'new' && !isNewChat) getRcToken().catch(() => {});
  }, [roomId, isNewChat]);

  useEffect(() => {
    if (isNewChat) {
      setLoading(false);
      return;
    }
    setReadReceiptMap({});
    loadHistory();
    lastLoadHistoryAtRef.current = Date.now();
    if (effectiveRoomId && effectiveRoomId !== 'new') markRoomRead(effectiveRoomId);
  }, [loadHistory, roomId, effectiveRoomId, isNewChat, setLoading, setReadReceiptMap]);

  useAppFocusEffect(
    useCallback(() => {
      if (!roomId || roomId === 'new' || isNewChat) return;
      if (lastFocusedRoomRef.current === roomId!) {
        const now = Date.now();
        if (now - lastLoadHistoryAtRef.current < HISTORY_FOCUS_THROTTLE_MS) return;
        loadHistory();
        lastLoadHistoryAtRef.current = now;
      } else {
        lastFocusedRoomRef.current = roomId!;
      }
    }, [roomId, isNewChat, loadHistory])
  );

  useEffect(() => {
    NetInfo.fetch().then((s) => setIsOnline(s.isConnected === true));
    const unsub = NetInfo.addEventListener((state) => {
      setIsOnline(state.isConnected === true);
      if (!state.isConnected) return;
      const rid = effectiveRoomId && effectiveRoomId !== 'new' ? effectiveRoomId : null;
      processSendQueue((sentRoomId, msg) => {
        if (sentRoomId === rid) {
          setMessages((p) => {
            if (p.some((m) => m._id === msg._id)) return p;
            const next = [msg, ...p];
            if (rid) {
              setRoomMessagesMemory(rid, type || 'd', next);
              setCachedRoomMessages(rid, type || 'd', next);
            }
            return next;
          });
          saveRecentSent(sentRoomId, msg.msg ?? '', msg.ts)
            .then(() => {
              DeviceEventEmitter.emit('ImRecentSentChanged', { rid: sentRoomId });
            })
            .catch(() => {});
        }
      }).catch(() => {});
    });
    return () => unsub();
  }, [effectiveRoomId, setMessages, type, setIsOnline]);

  useEffect(() => {
    if (type !== 'p' || !roomId) return;
    Promise.all([getGroupMembers(roomId), getSimpleUserList()])
      .then(([res, users]) => {
        const list = (res?.members as Array<{ username?: string; name?: string }>) ?? [];
        const nm: Record<string, string> = {};
        users.forEach((u) => {
          nm['yu_' + u.id] = u.nickname || u.username || String(u.id);
        });
        const displayNames = list.map((m) => {
          const u = m.username || m.name || '';
          return nm[u] || m.name || m.username || u || '未知';
        });
        setGroupMemberNames(displayNames);
      })
      .catch(() => {
        if (__DEV__) console.warn('[useImRoomInit] Failed to load group members');
      });
  }, [type, roomId, setGroupMemberNames]);

  useEffect(() => {
    if (!effectiveRoomId || effectiveRoomId === 'new') return;
    getMeetingsByConversationRid(effectiveRoomId)
      .then(setMeetings)
      .catch(() => setMeetings([]));
  }, [effectiveRoomId, setMeetings]);

  useEffect(() => {
    const ev = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const sub = Keyboard.addListener(ev, () => {
      setShowPanel(false);
      setShowEmojiPanel(false);
    });
    return () => sub.remove();
  }, [setShowPanel, setShowEmojiPanel]);
}
