/**
 * 消息列表展示逻辑：筛选、排序、预览、展示名
 */
import { useCallback, useMemo } from 'react';
import type { RcSubscription } from '@/src/services/im/rocketChat';
import type { SystemUserVO } from '@/src/services/systemUser';
import { extractLastMessagePreview } from '@/src/features/message/messageUtils';
import { getUserId } from '@/src/store/auth';
import type { RecentSentMap } from '@/src/utils/imRecentSent';
import { getRoomMessagesMemory } from '@/src/services/im/imCache';

export function useMessageDisplayList(
  list: RcSubscription[],
  filterKey: string,
  hiddenRids: Set<string>,
  roomSettingsMap: Record<string, { mute?: boolean; pin?: boolean }>,
  draftMap: Record<string, string>,
  lastMessageMap: Record<string, { msg: string; ts?: string }>,
  recentSentMap: RecentSentMap,
  groupDisplayNames: Record<string, string>,
  hasUnreadNotify: boolean,
  userMapRef: React.MutableRefObject<Map<number, SystemUserVO>>,
  t: (key: string, options?: Record<string, unknown>) => string
) {
  const myUserId = getUserId();
  const myUsername = myUserId != null ? `yu_${myUserId}` : undefined;

  const getEffectiveUnread = useCallback(
    (sub: RcSubscription): number => {
      const base = sub.unread ?? 0;
      if (base <= 0) return 0;

      const lastMsg = sub.lastMessage as
        | (Record<string, unknown> & {
            t?: string;
            u?: { _id?: string | number; username?: string };
          })
        | undefined;
      if (!lastMsg || typeof lastMsg !== 'object') return base;

      const msgType = lastMsg.t as string | undefined;
      if (msgType === 'call_started' || msgType === 'call_ended') {
        // 仅当「最后一条是通话系统消息」且未读数为 1 时，根据发送者进一步判断
        if (base !== 1) return base;
        const sender = lastMsg.u;
        const senderIdRaw = sender?._id;
        const senderId =
          typeof senderIdRaw === 'string'
            ? Number(senderIdRaw)
            : (senderIdRaw as number | undefined);
        const senderUsername = sender?.username;

        const isMe =
          (myUserId != null && senderId === myUserId) ||
          (!!myUsername && senderUsername === myUsername);

        if (isMe) return 0;
      }

      // 兜底：若最近一次发送缓存是「通话类型」，也认为这 1 条是自己发起的通话，不展示未读
      const recent = recentSentMap[sub.rid];
      if (base === 1 && recent?.type === 'call') return 0;

      return base;
    },
    [myUserId, myUsername, recentSentMap]
  );

  const getLastActivityTs = useCallback(
    (item: RcSubscription): number => {
      const roomType = item.t || 'd';
      const cached = getRoomMessagesMemory(item.rid, roomType);
      const cachedTs = cached && cached.length > 0
        ? (cached[0] as unknown as Record<string, unknown>).ts as string | undefined
        : undefined;
      const ts =
        recentSentMap[item.rid]?.ts ??
        lastMessageMap[item.rid]?.ts ??
        cachedTs ??
        (item.lastMessage &&
        typeof item.lastMessage === 'object' &&
        'ts' in item.lastMessage
          ? (item.lastMessage as { ts?: string }).ts
          : undefined) ??
        item.ts;
      if (typeof ts === 'number') return ts > 1e12 ? ts : ts * 1000;
      if (typeof ts === 'string') return new Date(ts).getTime() || 0;
      return 0;
    },
    [lastMessageMap, recentSentMap]
  );

  const displayList = useMemo(() => {
    let arr = list.filter((s) => !hiddenRids.has(s.rid));

    if (filterKey === 'unread') arr = arr.filter((x) => getEffectiveUnread(x) > 0);
    else if (filterKey === 'at') arr = arr.filter((x) => (x.userMentions ?? 0) > 0);
    else if (filterKey === 'single') arr = arr.filter((x) => x.t === 'd');
    else if (filterKey === 'group') arr = arr.filter((x) => x.t === 'p' || x.t === 'c');

    if (filterKey === 'all' || filterKey === 'single') {
      for (const key of Object.keys(draftMap)) {
        if (key.startsWith('new:')) {
          const userId = parseInt(key.slice(4), 10);
          if (!Number.isNaN(userId)) {
            const user = userMapRef.current.get(userId);
            const displayName =
              user?.nickname || user?.username || t('message.userDisplay', { id: userId });
            arr = [
              {
                rid: key,
                t: 'd',
                name: `yu_${userId}`,
                fname: displayName,
                _id: key,
              } as RcSubscription,
              ...arr,
            ];
          }
        }
      }
    }

    const map = roomSettingsMap;
    const isPinned = (rid: string) => !!map[String(rid)]?.pin;
    return [...arr].sort((a, b) => {
      const aPin = isPinned(a.rid);
      const bPin = isPinned(b.rid);
      if (aPin && !bPin) return -1;
      if (!aPin && bPin) return 1;
      const ta = getLastActivityTs(a);
      const tb = getLastActivityTs(b);
      const diff = tb - ta;
      if (diff !== 0) return diff;
      return (a.rid || '').localeCompare(b.rid || '');
    });
  }, [
    list,
    filterKey,
    hiddenRids,
    roomSettingsMap,
    draftMap,
    getLastActivityTs,
    userMapRef,
    t,
  ]);

  const showNotifyRow = filterKey === 'all' || (filterKey === 'unread' && hasUnreadNotify);

  const resolveDisplayName = useCallback(
    (sub: RcSubscription): string => {
      if (sub.t === 'p' || sub.t === 'c') {
        const stored = groupDisplayNames[sub.rid];
        if (stored) return stored;
        return sub.fname || sub.name || t('message.groupChat');
      }
      const name = sub.fname || sub.name;
      if (name?.startsWith('yu_')) {
        const yudaoId = parseInt(name.substring(3), 10);
        if (!isNaN(yudaoId)) {
          const user = userMapRef.current.get(yudaoId);
          if (user) return user.nickname || user.username || name;
          return sub.fname || name || sub.rid;
        }
      }
      return name || sub.rid;
    },
    [groupDisplayNames, userMapRef, t]
  );

  const getLastMessagePreview = useCallback(
    (sub: RcSubscription): string => {
      const recent = recentSentMap[sub.rid]?.msg;
      if (recent != null && String(recent).trim() !== '') return String(recent).trim();
      const fromMap = lastMessageMap[sub.rid]?.msg;
      if (fromMap != null && String(fromMap).trim() !== '') return String(fromMap).trim();
      const roomType = sub.t || 'd';
      const cached = getRoomMessagesMemory(sub.rid, roomType);
      if (cached && cached.length > 0) {
        const cachePreview = extractLastMessagePreview(
          cached[0] as unknown as Record<string, unknown>, t
        );
        if (cachePreview) return cachePreview;
      }
      const preview = extractLastMessagePreview(
        sub.lastMessage as Record<string, unknown> | undefined,
        t
      );
      return preview || '';
    },
    [lastMessageMap, recentSentMap, t]
  );

  const getItemPreview = useCallback(
    (item: RcSubscription): { text: string; isDraft: boolean } => {
      const draft = draftMap[item.rid];
      if (draft) return { text: draft, isDraft: true };
      return { text: getLastMessagePreview(item), isDraft: false };
    },
    [draftMap, getLastMessagePreview]
  );

  const getItemAvatarUri = useCallback((sub: RcSubscription): string | undefined => {
    if (sub.t !== 'd') return undefined;
    const name = sub.fname || sub.name;
    if (!name?.startsWith('yu_')) return undefined;
    const id = parseInt(name.substring(3), 10);
    if (isNaN(id)) return undefined;
    return userMapRef.current.get(id)?.avatar;
  }, [userMapRef]);

  return {
    displayList,
    showNotifyRow,
    getItemPreview,
    resolveDisplayName,
    getItemAvatarUri,
    getLastActivityTs,
    getEffectiveUnread,
  };
}
