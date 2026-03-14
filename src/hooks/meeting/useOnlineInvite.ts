/**
 * 会议邀请：数据加载、部门分组、选择、提交
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { type SystemUserVO } from '@/src/services/systemUser';
import { type DeptVO } from '@/src/services/dept';
import { getUserId } from '@/src/store/auth';
import { getCachedUserProfile } from '@/src/store/userProfile';
import { isUnauthorizedError } from '@/src/services/api';
import { inviteMeetingParticipants, getMeeting } from '@/src/services/meeting/online';
import { createDm, sendCustomMessage } from '@/src/services/im/rocketChat';
import { loadInviteData, buildDeptSections, getPostName, type DeptSection } from '@/src/features/meeting/onlineInviteUtils';

export function useOnlineInvite(
  meetingId: number,
  meetingTitle: string,
  routerOrOnSuccess: { back?: () => void; onSuccess?: () => void }
) {
  const { t } = useTranslation();
  const [depts, setDepts] = useState<DeptVO[]>([]);
  const [allUsers, setAllUsers] = useState<SystemUserVO[]>([]);
  const [postMap, setPostMap] = useState<Map<number | string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [existingParticipantIds, setExistingParticipantIds] = useState<Set<number>>(new Set());

  const loadData = useCallback(async () => {
    if (!meetingId || meetingId <= 0) {
      setLoading(false);
      return;
    }
    try {
      const [cached, meeting] = await Promise.all([
        loadInviteData(),
        getMeeting(meetingId),
      ]);
      setPostMap(cached.postMap);
      setDepts(cached.depts);
      const myId = getUserId();
      const existing = new Set((meeting.participants ?? []).map((p) => p.userId));
      setExistingParticipantIds(existing);
      setAllUsers(
        cached.users.filter((u) => (u.status === undefined || u.status === 0) && u.id !== myId)
      );
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('common.failed'));
    } finally {
      setLoading(false);
    }
  }, [meetingId, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sections: DeptSection[] = useMemo(
    () => buildDeptSections(depts, allUsers, searchKeyword, t),
    [depts, allUsers, searchKeyword, t]
  );

  const toggle = useCallback(
    (user: SystemUserVO) => {
      if (existingParticipantIds.has(user.id)) return;
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(user.id)) next.delete(user.id);
        else next.add(user.id);
        return next;
      });
    },
    [existingParticipantIds]
  );

  const onConfirm = useCallback(async () => {
    const userIds = Array.from(selectedIds);
    if (userIds.length === 0) {
      Alert.alert(t('common.tip'), t('im.selectAtLeastOne'));
      return;
    }
    if (!meetingId || meetingId <= 0) return;

    setSubmitting(true);
    try {
      await inviteMeetingParticipants(meetingId, userIds);

      if (routerOrOnSuccess.onSuccess) {
        routerOrOnSuccess.onSuccess();
      } else {
        routerOrOnSuccess.back?.();
      }

      // IM 通知在后台异步发送，不阻塞关闭弹窗
      const profile = getCachedUserProfile();
      const inviterName = profile?.nickname || profile?.username || t('im.you');
      const inviterId = getUserId() ?? 0;
      userIds.forEach((userId) => {
        createDm(userId)
          .then((dm) => {
            if (dm?.roomId) {
              return sendCustomMessage(dm.roomId, 'meeting_invite', '', {
                meetingId,
                inviterId,
                inviterName,
                meetingTitle: meetingTitle || t('im.meeting'),
              });
            }
          })
          .catch(() => {});
      });
    } catch (e) {
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('common.failed'));
    } finally {
      setSubmitting(false);
    }
  }, [meetingId, meetingTitle, selectedIds, routerOrOnSuccess, t]);

  const getPostNameForUser = useCallback(
    (postIds?: number[] | string[]) =>
      getPostName(postMap, postIds, t('common.employee')),
    [postMap, t]
  );

  return {
    loading,
    searchKeyword,
    setSearchKeyword,
    selectedIds,
    submitting,
    existingParticipantIds,
    sections,
    toggle,
    onConfirm,
    getPostNameForUser,
  };
}
