/**
 * 消息列表滑动手势与操作（标记已读/未读、不显示、删除）
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { markRoomRead, leaveRoom, setHiddenRoomIds, type RcSubscription } from '@/src/services/im/rocketChat';
import { getDraftMap, clearDraft } from '@/src/utils/imDrafts';
import { addManualUnread, removeManualUnread } from '@/src/utils/imManualUnread';
import { useRegisterSwipeMenuClose } from '@/src/contexts/SwipeMenuContext';

export function useMessageSwipeActions(
  setList: React.Dispatch<React.SetStateAction<RcSubscription[]>>,
  hiddenRids: Set<string>,
  setHiddenRids: React.Dispatch<React.SetStateAction<Set<string>>>,
  setDraftMap: React.Dispatch<React.SetStateAction<Record<string, string>>>,
  t: (key: string) => string
) {
  const [openRowRid, setOpenRowRid] = useState<string | null>(null);
  const registerSwipeMenuClose = useRegisterSwipeMenuClose();

  useEffect(() => {
    if (!registerSwipeMenuClose) return;
    return registerSwipeMenuClose(() => setOpenRowRid(null));
  }, [registerSwipeMenuClose]);

  const onMarkUnread = useCallback((item: RcSubscription) => {
    addManualUnread(item.rid).catch(() => {});
    setList((prev) =>
      prev.map((s) => (s.rid === item.rid ? { ...s, unread: Math.max(1, (s.unread ?? 0) + 1) } : s))
    );
  }, [setList]);

  const onMarkRead = useCallback(async (item: RcSubscription) => {
    await markRoomRead(item.rid);
    removeManualUnread(item.rid).catch(() => {});
    setList((prev) =>
      prev.map((s) => (s.rid === item.rid ? { ...s, unread: 0 } : s))
    );
  }, [setList]);

  const onHide = useCallback(
    (rid: string) => {
      if (rid.startsWith('new:')) {
        clearDraft(rid).then(() => getDraftMap().then(setDraftMap));
        return;
      }
      Alert.alert(
        t('message.hideConfirmTitle'),
        t('message.hideConfirmMessage'),
        [
          {
            text: t('message.gotIt'),
            onPress: () => {
              setHiddenRids((prev) => {
                const next = new Set(prev).add(rid);
                setHiddenRoomIds([...next]).catch(() => {});
                return next;
              });
            },
          },
        ]
      );
    },
    [t, setHiddenRids, setDraftMap]
  );

  const onDelete = useCallback(
    async (item: RcSubscription) => {
      if (item.rid.startsWith('new:')) {
        await clearDraft(item.rid);
        getDraftMap().then(setDraftMap);
        return;
      }
      await leaveRoom(item.rid, item.t);
      setHiddenRids((prev) => {
        const next = new Set(prev).add(item.rid);
        setHiddenRoomIds([...next]).catch(() => {});
        return next;
      });
    },
    [setHiddenRids, setDraftMap]
  );

  return {
    openRowRid,
    setOpenRowRid,
    onMarkUnread,
    onMarkRead,
    onHide,
    onDelete,
  };
}
