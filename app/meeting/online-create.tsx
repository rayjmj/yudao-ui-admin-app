/**
 * 创建在线会议 — 参会人员多选 + 完整表单
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { IconIon } from '@/src/platform/IconIon';
import DatePickerSingleModal from '@/src/platform/DatePickerSingleModal';
import TimePickerModalPlatform from '@/src/platform/TimePickerModal';
import { createMeeting } from '@/src/services/meeting/online';
import * as ExpoLinking from 'expo-linking';
import { type SystemUserVO } from '@/src/services/systemUser';
import { consumeMeetingParticipantResult } from '@/src/store/meetingParticipantSelect';

const MEETING_BLUE = '#1890ff';

function getMeetingLink(meetingId: number): string {
  return ExpoLinking.createURL('meeting/online-detail', { queryParams: { id: String(meetingId) } });
}

function padTwo(n: number) { return String(n).padStart(2, '0'); }

function formatDate(d: Date) {
  return `${d.getFullYear()}-${padTwo(d.getMonth() + 1)}-${padTwo(d.getDate())}`;
}

function formatTime(d: Date) {
  return `${padTwo(d.getHours())}:${padTwo(d.getMinutes())}`;
}

function toLocalISO(dateStr: string, timeStr: string): string {
  return `${dateStr}T${timeStr}:00`;
}

export default function OnlineMeetingCreateScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ conversationRid?: string; conversationName?: string }>();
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

  // Participant selection — 通过 select-participants 全屏选择
  const [selectedUsers, setSelectedUsers] = useState<SystemUserVO[]>([]);

  useFocusEffect(
    useCallback(() => {
      const result = consumeMeetingParticipantResult();
      if (result !== null) {
        setSelectedUsers(result);
      }
    }, [])
  );

  const startDateStr = formatDate(startDate);
  const startTimeStr = formatTime(startTime);
  const endDateStr = formatDate(endDate);
  const endTimeStr = formatTime(endTime);

  const toggleUser = (id: number) => {
    setSelectedUsers((prev) => prev.filter((u) => u.id !== id));
  };

  const openParticipantPicker = () => {
    const initialIds = selectedUsers.map((u) => u.id).join(',');
    router.push({ pathname: '/meeting/select-participants', params: { initialIds } });
  };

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
      const participants = selectedUsers.map((u) => ({
        userId: u.id,
        role: 'PARTICIPANT' as const,
      }));
      // 后端 LocalDateTime 反序列化器期望 epoch 毫秒数，非 ISO 字符串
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
          onPress: () => router.replace({
            pathname: '/meeting/online-detail',
            params: { id: String(meetingId) },
          }),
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

  const durationLabel = useMemo(() => {
    if (durationMinutes <= 0) return '';
    const h = Math.floor(durationMinutes / 60);
    const m = durationMinutes % 60;
    if (h > 0 && m > 0) return `${h}h ${m}min`;
    if (h > 0) return `${h}h`;
    return `${m}min`;
  }, [durationMinutes]);

  return (
    <View style={s.page}>
      <View style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.headerInner}>
          <TouchableOpacity
            onPress={() => router.back()}
            activeOpacity={0.5}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={s.backBtn}
          >
            <Text style={s.backArrow}>{'‹'}</Text>
          </TouchableOpacity>
          <Text style={s.headerTitle}>{t('im.createMeeting')}</Text>
          <View style={s.backBtn} />
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={s.body} contentContainerStyle={[s.bodyContent, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          {/* Title */}
          <View style={s.card}>
            <Text style={s.label}>{t('im.meetingTitle')} <Text style={s.required}>*</Text></Text>
            <SafeTextInput
              style={s.input}
              value={title}
              onChangeText={setTitle}
              placeholder={t('im.meetingTitlePlaceholder')}
              placeholderTextColor={Theme.textPlaceholder}
              maxLength={255}
            />
          </View>

          {/* Description */}
          <View style={s.card}>
            <Text style={s.label}>{t('im.meetingDesc')}</Text>
            <SafeTextInput
              style={[s.input, s.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder={t('im.meetingDescPlaceholder')}
              placeholderTextColor={Theme.textPlaceholder}
              multiline
              numberOfLines={3}
            />
          </View>

          {/* Time */}
          <View style={s.card}>
            <Text style={s.label}>{t('im.meetingStartTime')}</Text>
            <View style={s.dateTimeRow}>
              <Pressable style={[s.pickerBtn, s.dateBtn]} onPress={() => setShowStartDatePicker(true)}>
                <IconIon name="calendar-outline" size={16} color={Theme.textSecondary} />
                <Text style={s.pickerBtnText}>{startDateStr}</Text>
              </Pressable>
              <Pressable style={[s.pickerBtn, s.timeBtn]} onPress={() => setShowStartTimePicker(true)}>
                <IconIon name="time-outline" size={16} color={Theme.textSecondary} />
                <Text style={s.pickerBtnText}>{startTimeStr}</Text>
              </Pressable>
            </View>

            <View style={s.fieldSpacer} />
            <Text style={s.label}>{t('im.meetingEndTime')}</Text>
            <View style={s.dateTimeRow}>
              <Pressable style={[s.pickerBtn, s.dateBtn]} onPress={() => setShowEndDatePicker(true)}>
                <IconIon name="calendar-outline" size={16} color={Theme.textSecondary} />
                <Text style={s.pickerBtnText}>{endDateStr}</Text>
              </Pressable>
              <Pressable style={[s.pickerBtn, s.timeBtn]} onPress={() => setShowEndTimePicker(true)}>
                <IconIon name="time-outline" size={16} color={Theme.textSecondary} />
                <Text style={s.pickerBtnText}>{endTimeStr}</Text>
              </Pressable>
            </View>

            {durationMinutes > 0 && (
              <View style={s.durationRow}>
                <IconIon name="hourglass-outline" size={14} color={Theme.textSecondary} />
                <Text style={s.durationText}>{durationLabel}</Text>
              </View>
            )}
          </View>

          {/* Participants */}
          <View style={s.card}>
            <View style={s.labelRow}>
              <Text style={s.label}>{t('im.meetingParticipants')}</Text>
              <TouchableOpacity onPress={openParticipantPicker} activeOpacity={0.6}>
                <Text style={s.addLink}>{t('im.addParticipant')}</Text>
              </TouchableOpacity>
            </View>

            {selectedUsers.length > 0 ? (
              <View style={s.chipContainer}>
                {selectedUsers.map((u) => (
                  <View key={u.id} style={s.chip}>
                    {u.avatar ? (
                      <Image source={{ uri: u.avatar }} style={s.chipAvatar} />
                    ) : (
                      <View style={[s.chipAvatar, s.chipAvatarPlaceholder]}>
                        <Text style={s.chipAvatarText}>{(u.nickname || u.username || '?')[0]}</Text>
                      </View>
                    )}
                    <Text style={s.chipName} numberOfLines={1}>{u.nickname || u.username}</Text>
                    <TouchableOpacity onPress={() => toggleUser(u.id)} hitSlop={8}>
                      <IconIon name="close-circle" size={16} color="#bbb" />
                    </TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity style={s.addChip} onPress={openParticipantPicker} activeOpacity={0.6}>
                  <IconIon name="add" size={20} color={MEETING_BLUE} />
                </TouchableOpacity>
              </View>
            ) : (
              <Pressable style={s.emptyParticipants} onPress={openParticipantPicker}>
                <IconIon name="people-outline" size={24} color="#ccc" />
                <Text style={s.emptyParticipantsText}>{t('im.addParticipant')}</Text>
              </Pressable>
            )}
          </View>

          {/* Submit */}
          <Pressable
            style={[s.submitBtn, submitting && s.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={s.submitBtnText}>{t('im.createMeeting')}</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Date/Time pickers */}
      <DatePickerSingleModal
        visible={showStartDatePicker}
        title={t('im.meetingStartTime')}
        value={startDate}
        minimumDate={new Date()}
        onConfirm={(d) => { setStartDate(d); setShowStartDatePicker(false); }}
        onClose={() => setShowStartDatePicker(false)}
      />
      <TimePickerModalPlatform
        visible={showStartTimePicker}
        title={t('im.meetingStartTime')}
        value={{ hours: startTime.getHours(), minutes: startTime.getMinutes() }}
        onConfirm={({ hours, minutes }) => {
          const d = new Date(startTime); d.setHours(hours, minutes, 0, 0); setStartTime(d);
          setShowStartTimePicker(false);
        }}
        onClose={() => setShowStartTimePicker(false)}
      />
      <DatePickerSingleModal
        visible={showEndDatePicker}
        title={t('im.meetingEndTime')}
        value={endDate}
        minimumDate={startDate}
        onConfirm={(d) => { setEndDate(d); setShowEndDatePicker(false); }}
        onClose={() => setShowEndDatePicker(false)}
      />
      <TimePickerModalPlatform
        visible={showEndTimePicker}
        title={t('im.meetingEndTime')}
        value={{ hours: endTime.getHours(), minutes: endTime.getMinutes() }}
        onConfirm={({ hours, minutes }) => {
          const d = new Date(endTime); d.setHours(hours, minutes, 0, 0); setEndTime(d);
          setShowEndTimePicker(false);
        }}
        onClose={() => setShowEndTimePicker(false)}
      />

    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  header: { backgroundColor: Theme.bgWhite },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: { width: 32, alignItems: 'flex-start', justifyContent: 'center' },
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  body: { flex: 1 },
  bodyContent: { padding: rpx(24) },

  card: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(16),
    padding: rpx(28),
    marginBottom: rpx(20),
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  label: { fontSize: rpx(26), color: Theme.textSecondary, marginBottom: rpx(12), fontWeight: '500' },
  required: { color: '#f5222d' },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addLink: { fontSize: rpx(26), color: MEETING_BLUE, fontWeight: '500' },
  input: {
    backgroundColor: Theme.bgPage,
    borderRadius: rpx(8),
    padding: rpx(20),
    fontSize: rpx(28),
    color: Theme.textPrimary,
  },
  textArea: { minHeight: rpx(120), textAlignVertical: 'top' },
  fieldSpacer: { height: rpx(20) },
  dateTimeRow: { flexDirection: 'row', gap: rpx(12) },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(10),
    backgroundColor: Theme.bgPage,
    borderRadius: rpx(8),
    padding: rpx(20),
  },
  dateBtn: { flex: 2 },
  timeBtn: { flex: 1 },
  pickerBtnText: { fontSize: rpx(28), color: Theme.textPrimary },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(8),
    marginTop: rpx(16),
    paddingTop: rpx(16),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#f0f0f0',
  },
  durationText: { fontSize: rpx(24), color: Theme.textSecondary },

  chipContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: rpx(12) },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(8),
    backgroundColor: Theme.bgPage,
    borderRadius: rpx(28),
    paddingVertical: rpx(8),
    paddingLeft: rpx(8),
    paddingRight: rpx(14),
  },
  chipAvatar: { width: rpx(40), height: rpx(40), borderRadius: rpx(20) },
  chipAvatarPlaceholder: { backgroundColor: MEETING_BLUE, alignItems: 'center', justifyContent: 'center' },
  chipAvatarText: { fontSize: rpx(20), color: '#fff', fontWeight: '600' },
  chipName: { fontSize: rpx(24), color: Theme.textPrimary, maxWidth: rpx(140) },
  addChip: {
    width: rpx(56), height: rpx(56), borderRadius: rpx(28),
    borderWidth: 1, borderColor: MEETING_BLUE, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center',
  },
  emptyParticipants: {
    alignItems: 'center',
    paddingVertical: rpx(28),
    gap: rpx(8),
  },
  emptyParticipantsText: { fontSize: rpx(24), color: '#bbb' },

  submitBtn: {
    backgroundColor: MEETING_BLUE,
    borderRadius: rpx(12),
    padding: rpx(24),
    alignItems: 'center',
    marginTop: rpx(12),
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { fontSize: rpx(30), color: '#fff', fontWeight: '600' },

});
