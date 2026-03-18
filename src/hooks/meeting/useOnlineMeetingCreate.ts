/**
 * 创建在线会议表单逻辑
 */
import { useCallback, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { useTranslation } from 'react-i18next';
import { createMeeting } from '@/src/services/meeting/online';
import { consumeMeetingParticipantResult } from '@/src/store/meetingParticipantSelect';
import type { SystemUserVO } from '@/src/services/systemUser';
import { formatDate, formatTime, toLocalISO, formatDurationMinutes } from '@/src/features/meeting/onlineCreateUtils';

export function useOnlineMeetingCreate() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const params = useAppLocalSearchParams<{ conversationRid?: string; conversationName?: string }>();
  const conversationRid = params.conversationRid ?? '';
  const conversationName = params.conversationName ?? '';

  const [title, setTitle] = useState(conversationName ? `${conversationName} - 会议` : '');
  const [description, setDescription] = useState('');
  const now = new Date();
  const defaultStart = new Date(now.getTime() + 30 * 60 * 1000);
  const defaultEnd = new Date(now.getTime() + 90 * 60 * 1000);

  const [startDate, setStartDate] = useState(defaultStart);
  const [startTime, setStartTime] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [endTime, setEndTime] = useState(defaultEnd);

  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<SystemUserVO[]>([]);

  useAppFocusEffect(
    useCallback(() => {
      const result = consumeMeetingParticipantResult();
      if (result !== null) setSelectedUsers(result);
    }, [])
  );

  const startDateStr = formatDate(startDate);
  const startTimeStr = formatTime(startTime);
  const endDateStr = formatDate(endDate);
  const endTimeStr = formatTime(endTime);

  const toggleUser = useCallback((id: number) => {
    setSelectedUsers((prev) => prev.filter((u) => u.id !== id));
  }, []);

  const openParticipantPicker = useCallback(() => {
    const initialIds = selectedUsers.map((u) => u.id).join(',');
    router.push({ pathname: '/meeting/select-participants', params: { initialIds } });
  }, [selectedUsers, router]);

  const handleSubmit = useCallback(async () => {
    if (!title.trim()) {
      Alert.alert(t('common.tip'), t('im.meetingTitlePlaceholder'));
      return;
    }
    const startISO = toLocalISO(startDateStr, startTimeStr);
    const endISO = toLocalISO(endDateStr, endTimeStr);
    if (new Date(endISO) <= new Date(startISO)) {
      Alert.alert(t('common.tip'), t('meeting.endAfterStart'));
      return;
    }
    setSubmitting(true);
    try {
      const participants = selectedUsers.map((u) => ({ userId: u.id, role: 'PARTICIPANT' as const }));
      const meetingId = await createMeeting({
        title: title.trim(),
        description: description.trim() || undefined,
        startTime: new Date(startISO).getTime(),
        endTime: new Date(endISO).getTime(),
        participants: participants.length > 0 ? participants : undefined,
        imConversationRid: conversationRid || undefined,
      });
      Alert.alert('', t('im.meetingCreated'), [
        {
          text: t('im.viewDetail'),
          onPress: () => {
            router.back();
            router.push({ pathname: '/meeting/online-detail', params: { id: String(meetingId) } });
          },
        },
      ]);
    } catch (e) {
      Alert.alert(t('common.tip'), e instanceof Error ? e.message : t('common.failed'));
    } finally {
      setSubmitting(false);
    }
  }, [title, description, startDateStr, startTimeStr, endDateStr, endTimeStr, selectedUsers, conversationRid, router, t]);

  const durationMinutes = useMemo(() => {
    const startISO = toLocalISO(startDateStr, startTimeStr);
    const endISO = toLocalISO(endDateStr, endTimeStr);
    const diff = new Date(endISO).getTime() - new Date(startISO).getTime();
    return Math.round(diff / 60000);
  }, [startDateStr, startTimeStr, endDateStr, endTimeStr]);

  const durationLabel = useMemo(() => formatDurationMinutes(durationMinutes), [durationMinutes]);

  return {
    title,
    setTitle,
    description,
    setDescription,
    startDate,
    setStartDate,
    startTime,
    setStartTime,
    endDate,
    setEndDate,
    endTime,
    setEndTime,
    startDateStr,
    startTimeStr,
    endDateStr,
    endTimeStr,
    showStartDatePicker,
    setShowStartDatePicker,
    showStartTimePicker,
    setShowStartTimePicker,
    showEndDatePicker,
    setShowEndDatePicker,
    showEndTimePicker,
    setShowEndTimePicker,
    submitting,
    selectedUsers,
    toggleUser,
    openParticipantPicker,
    handleSubmit,
    durationMinutes,
    durationLabel,
    t,
    router,
  };
}
