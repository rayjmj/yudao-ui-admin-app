/**
 * 创建在线会议 — 参会人员多选 + 完整表单
 */
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { Theme } from '@/constants/theme';
import { IconIon } from '@/src/platform/IconIon';
import DatePickerSingleModal from '@/src/platform/DatePickerSingleModal';
import TimePickerModalPlatform from '@/src/platform/TimePickerModal';
import { useOnlineMeetingCreate } from '@/src/hooks/meeting/useOnlineMeetingCreate';
import {
  OnlineMeetingCreateHeader,
  OnlineMeetingCreateParticipantChips,
  OnlineMeetingCreateDateTimeRow,
} from '@/src/components/meeting';
import { onlineCreateStyles as s } from '@/src/features/meeting/onlineCreateStyles';

export default function OnlineMeetingCreateScreen() {
  const insets = useSafeAreaInsets();
  const {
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
  } = useOnlineMeetingCreate();

  return (
    <View style={s.page}>
      <OnlineMeetingCreateHeader title={t('im.createMeeting')} topInset={insets.top} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={s.body} contentContainerStyle={[s.bodyContent, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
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

          <View style={s.card}>
            <Text style={s.label}>{t('im.meetingStartTime')}</Text>
            <OnlineMeetingCreateDateTimeRow
              dateStr={startDateStr}
              timeStr={startTimeStr}
              onPressDate={() => setShowStartDatePicker(true)}
              onPressTime={() => setShowStartTimePicker(true)}
            />
            <View style={s.fieldSpacer} />
            <Text style={s.label}>{t('im.meetingEndTime')}</Text>
            <OnlineMeetingCreateDateTimeRow
              dateStr={endDateStr}
              timeStr={endTimeStr}
              onPressDate={() => setShowEndDatePicker(true)}
              onPressTime={() => setShowEndTimePicker(true)}
            />
            {durationMinutes > 0 && (
              <View style={s.durationRow}>
                <IconIon name="hourglass-outline" size={14} color={Theme.textSecondary} />
                <Text style={s.durationText}>{durationLabel}</Text>
              </View>
            )}
          </View>

          <View style={s.card}>
            <View style={s.labelRow}>
              <Text style={s.label}>{t('im.meetingParticipants')}</Text>
              <TouchableOpacity onPress={openParticipantPicker} activeOpacity={0.6}>
                <Text style={s.addLink}>{t('im.addParticipant')}</Text>
              </TouchableOpacity>
            </View>
            <OnlineMeetingCreateParticipantChips
              selectedUsers={selectedUsers}
              onToggleUser={toggleUser}
              onOpenPicker={openParticipantPicker}
              addLabel={t('im.addParticipant')}
            />
          </View>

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
