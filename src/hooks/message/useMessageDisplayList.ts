/**
 * 消息列表展示逻辑：筛选、排序、预览、展示名
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { RcSubscription } from '@/src/services/im/rocketChat';
import type { SystemUserVO } from '@/src/services/systemUser';
import { getUserId } from '@/src/store/auth';
import type { RecentSentMap } from '@/src/utils/imRecentSent';
import { getRoomMessagesMemory } from '@/src/services/im/imCache';
import { getManualUnreadRids, isManualUnread } from '@/src/utils/imManualUnread';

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

  // 手动标记未读的房间 ID（持久化），初始化时从 AsyncStorage 加载
  const [manualUnreadRids, setManualUnreadRids] = useState<Set<string>>(new Set());
  useEffect(() => {
    getManualUnreadRids().then(setManualUnreadRids).catch(() => {});
  }, [list]); // list 变化时重新读取，确保 onMarkUnread / onMarkRead 写入后能反映

  const getEffectiveUnread = useCallback(
    (sub: RcSubscription): number => {
      const base = sub.unread ?? 0;

      // 手动标记未读的房间，至少返回 1
      if (base <= 0 && (manualUnreadRids.has(sub.rid) || isManualUnread(sub.rid))) return 1;
      if (base <= 0) return 0;

      const lastMsg = sub.lastMessage as
        | (Record<string, unknown> & {
            t?: string;
            u?: { _id?: string | number; username?: string };
          })
        | undefined;
      if (!lastMsg || typeof lastMsg !== 'object') return base;

      const msgType = lastMsg.t as string | undefined;
      if (msgType === 'call_started' || msgType === 'call_ended' || msgType === 'call_rejected' || msgType === 'call_cancelled') {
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
    [myUserId, myUsername, recentSentMap, manualUnreadRids]
  );

  const getLastActivityTs = useCallback(
    (item: RcSubscription): number => {
      const roomType = item.t || 'd';
      const cached = getRoomMessagesMemory(item.rid, roomType);
      const cachedTs =
        cached && cached.length > 0
          ? ((cached[0] as unknown as Record<string, unknown>).ts as string | undefined)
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
    // 按 getLastActivityTs 排序（综合 recentSentMap/lastMessageMap/内存缓存/item.lastMessage.ts），
    // 确保显示顺序与显示时间一致，避免服务端 subscription.lastMessage.ts 滞后导致排序错位。
    const pinned: RcSubscription[] = [];
    const normal: RcSubscription[] = [];
    arr.forEach((item) => {
      if (isPinned(item.rid)) pinned.push(item);
      else normal.push(item);
    });
    normal.sort((a, b) => getLastActivityTs(b) - getLastActivityTs(a));
    return [...pinned, ...normal];
  }, [
    list,
    filterKey,
    hiddenRids,
    roomSettingsMap,
    draftMap,
    userMapRef,
    t,
    getEffectiveUnread,
    getLastActivityTs,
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
      const recent = recentSentMap[sub.rid];
      const fromMap = lastMessageMap[sub.rid];
      const recentMsg = recent?.msg != null && String(recent.msg).trim() !== '' ? String(recent.msg).trim() : '';
      const mapMsg = fromMap?.msg != null ? String(fromMap.msg).trim() : '';
      if (!recentMsg) return mapMsg;
      if (!mapMsg) return recentMsg;
      // 两者都有内容时，取时间戳更新的那条，避免 recentSent 过期时仍显示旧内容
      const recentTs = recent?.ts ? new Date(recent.ts).getTime() : 0;
      const mapTs = fromMap?.ts ? new Date(fromMap.ts).getTime() : 0;
      return mapTs >= recentTs ? mapMsg : recentMsg;
    },
    [lastMessageMap, recentSentMap]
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
