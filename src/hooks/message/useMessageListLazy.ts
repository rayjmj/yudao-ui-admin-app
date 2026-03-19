/**
 * 消息列表懒加载：头像、最后一条消息、预取
 */
import { useCallback, useRef } from 'react';
import {
  getRoomLastMessage,
  getGroupMembers,
  type RcSubscription,
} from '@/src/services/im/rocketChat';
import { type SystemUserVO } from '@/src/services/systemUser';
import {
  getCachedLastMsg,
  setCachedLastMsg,
  getCachedGroupAvatars,
  setCachedGroupAvatars,
  getRoomMessagesMemory,
} from '@/src/services/im/imCache';
import { prefetchRoomHistoryLazy } from '@/src/services/im/prefetchRoomHistories';
import { customMsgPreview, extractLastMessagePreview } from '@/src/features/message/messageUtils';
import type { RecentSentMap } from '@/src/utils/imRecentSent';
import { getDeletedMsgIds } from '@/src/utils/imDeletedMessages';

type LastMsgMap = Record<string, { msg: string; ts?: string }>;
type DraftMap = Record<string, string>;
type AvatarList = Array<{ uri?: string; letter: string }>;

export function useMessageListLazy(opts: {
  t: (key: string) => string;
  userMapRef: React.RefObject<Map<number, SystemUserVO>>;
  draftMap: DraftMap;
  recentSentMap: RecentSentMap;
  lastMessageMap: LastMsgMap;
  groupAvatarListMap: Record<string, AvatarList>;
  setLastMessageMap: React.Dispatch<React.SetStateAction<LastMsgMap>>;
  setGroupAvatarListMap: React.Dispatch<React.SetStateAction<Record<string, AvatarList>>>;
}) {
  const {
    t,
    userMapRef,
    draftMap,
    recentSentMap,
    lastMessageMap,
    groupAvatarListMap,
    setLastMessageMap,
    setGroupAvatarListMap,
  } = opts;
  const loadingAvatarRidsRef = useRef<Set<string>>(new Set());
  const loadingLastMsgRidsRef = useRef<Set<string>>(new Set());

  const supplementLastMessageLazy = useCallback(
    (sub: RcSubscription) => {
      const rid = sub.rid;
      if (!rid || rid.startsWith('new:')) return;
      if (loadingLastMsgRidsRef.current.has(rid)) return;
      if (draftMap[rid]) return;
      if (recentSentMap[rid]?.msg) return;
      if (lastMessageMap[rid]?.msg) return;
      if (extractLastMessagePreview(sub.lastMessage as Record<string, unknown> | undefined, t))
        return;
      const roomType = sub.t || 'd';
      // 不在此用 getRoomMessagesMemory 早退：首条可能已删除，且早退不会更新 lastMessageMap
      loadingLastMsgRidsRef.current.add(rid);
      getRoomLastMessage(rid, roomType)
        .then(async (msg) => {
          if (!msg) {
            // API returned nothing — check if prefetch populated memory cache in the meantime
            const fallback = getRoomMessagesMemory(rid, roomType);
            if (fallback && fallback.length > 0) {
              const fm = fallback[0] as unknown as Record<string, unknown>;
              const deletedSet = await getDeletedMsgIds(rid);
              if (fm._id && deletedSet.has(fm._id as string)) return;
              let text = customMsgPreview(fm.t as string | undefined, t);
              if (!text) text = ((fm.msg ?? fm.message ?? fm.text ?? '') as string).trim();
              if (!text) {
                const atts = fm.attachments as Array<Record<string, unknown>> | undefined;
                if (Array.isArray(atts) && atts.length > 0) {
                  const a = atts[0];
                  if (a?.image_url || a?.image_type) text = t('im.imageLabel');
                  else if (a?.audio_url || a?.audio_type) text = t('im.voiceLabel');
                  else if (a?.title_link || a?.title || fm.file) text = t('im.fileLabel');
                  else text = t('im.attachmentLabel');
                }
              }
              if (text) {
                setLastMessageMap((prev) => {
                  const next = { ...prev, [rid]: { msg: text, ts: fm.ts as string | undefined } };
                  setCachedLastMsg(next);
                  return next;
                });
              }
            }
            return;
          }
          const deletedSet = await getDeletedMsgIds(rid);
          if (msg._id && deletedSet.has(msg._id)) return;
          let text = customMsgPreview(msg.t, t);
          if (!text) text = (msg.msg ?? '').trim();
          if (!text && msg.attachments?.length) {
            const a = msg.attachments[0];
            if (a?.image_url || a?.image_type) text = t('im.imageLabel');
            else if (a?.audio_url || a?.audio_type) text = t('im.voiceLabel');
            else if (a?.title_link || a?.title || msg.file) text = t('im.fileLabel');
            else text = t('im.attachmentLabel');
          }
          if (text) {
            setLastMessageMap((prev) => {
              const next = { ...prev, [rid]: { msg: text, ts: msg.ts } };
              setCachedLastMsg(next);
              return next;
            });
          }
        })
        .catch(() => {})
        .finally(() => loadingLastMsgRidsRef.current.delete(rid));
    },
    [draftMap, recentSentMap, lastMessageMap, t, setLastMessageMap]
  );

  const loadGroupAvatarLazy = useCallback(
    (rid: string, roomType?: 'p' | 'c') => {
      if (!rid || rid.startsWith('new:')) return;
      if (loadingAvatarRidsRef.current.has(rid)) return;
      if (groupAvatarListMap[rid]?.length) return;
      loadingAvatarRidsRef.current.add(rid);
      getGroupMembers(rid, roomType)
        .then((res) => {
          const members = (res?.members as Array<{ username?: string; name?: string }>) ?? [];
          const avatarList: AvatarList = [];
          for (let i = 0; i < Math.min(9, members.length); i++) {
            const m = members[i];
            const username = m?.username ?? m?.name ?? '';
            let uri: string | undefined;
            let letter = '?';
            if (username.startsWith('yu_')) {
              const id = parseInt(username.substring(3), 10);
              if (!isNaN(id)) {
                const user = userMapRef.current?.get(id);
                if (user) {
                  uri = user.avatar;
                  letter = (user.nickname || user.username || username).charAt(0);
                }
              }
            }
            if (letter === '?') letter = (username || '?').charAt(0);
            avatarList.push({ uri, letter });
          }
          if (avatarList.length) {
            setGroupAvatarListMap((prev) => {
              const next = { ...prev, [rid]: avatarList };
              setCachedGroupAvatars(next);
              return next;
            });
          }
        })
        .catch(() => {})
        .finally(() => loadingAvatarRidsRef.current.delete(rid));
    },
    [groupAvatarListMap, userMapRef, setGroupAvatarListMap]
  );

  const onViewableItemsChangedRef = useRef(
    ({ viewableItems }: { viewableItems: Array<{ item: RcSubscription }> }) => {
      viewableItems.forEach(({ item }) => {
        if ((item.t === 'p' || item.t === 'c') && item.rid) {
          loadGroupAvatarLazy(item.rid, item.t as 'p' | 'c');
        }
        supplementLastMessageLazy(item);
        prefetchRoomHistoryLazy(item);
      });
    }
  );
  onViewableItemsChangedRef.current = ({
    viewableItems,
  }: {
    viewableItems: Array<{ item: RcSubscription }>;
  }) => {
    viewableItems.forEach(({ item }) => {
      if ((item.t === 'p' || item.t === 'c') && item.rid) {
        loadGroupAvatarLazy(item.rid, item.t as 'p' | 'c');
      }
      supplementLastMessageLazy(item);
      prefetchRoomHistoryLazy(item);
    });
  };

  const onViewableItemsChanged = useCallback(
    (info: { viewableItems: Array<{ item: RcSubscription }> }) => {
      onViewableItemsChangedRef.current(info);
    },
    []
  );

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 25,
    minimumViewTime: 100,
  }).current;

  return {
    loadGroupAvatarLazy,
    supplementLastMessageLazy,
    onViewableItemsChanged,
    viewabilityConfig,
  };
}
