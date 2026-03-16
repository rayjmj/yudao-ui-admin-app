/**
 * 预订会议室 — 选择日期、开始/结束时间、填写主题与备注并提交；展示该日已占用时段
 * 日期/时间选择器：iOS/Android 用 react-native-paper-dates，鸿蒙用纯 JS 组件
 */
import React, { useState, useCallback, useEffect } from 'react';
import { getErrorMessage } from '@/src/utils/logger';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { createBooking, listByRoom, type MeetingBookingByRoomVO } from '@/src/services/meeting/booking';
import DatePickerSingleModal from '@/src/platform/DatePickerSingleModal';
import TimePickerModalPlatform from '@/src/platform/TimePickerModal';

const MEETING_TEAL = '#0d9488';

const BOOKING_STATUS_KEYS: Record<number, string> = {
  0: 'meeting.statusCancelled',
  1: 'meeting.statusBooked',
  2: 'meeting.statusSigned',
  3: 'meeting.statusEnded',
};

function toDateOnly(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function toTimeHHMM(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatSlotTime(s: string): string {
  if (!s) return '--';
  const d = new Date(s);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 将日期 + 时间拼成 ISO 字符串（本地时区） */
function toLocalISO(dateStr: string, timeStr: string): string {
  const d = new Date(`${dateStr}T${timeStr}:00`);
  return d.toISOString();
}

export default function BookRoomScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const params = useAppLocalSearchParams<{ roomId: string }>();
  const roomId = Number(params.roomId);
  const [title, setTitle] = useState('');
  const [remark, setRemark] = useState('');
  const [bookingDate, setBookingDate] = useState(() => new Date());
  const [startTime, setStartTime] = useState(() => {
    const d = new Date();
    d.setMinutes(0);
    return d;
  });
  const [endTime, setEndTime] = useState(() => {
    const d = new Date();
    d.setHours(d.getHours() + 1);
    d.setMinutes(0);
    return d;
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [occupiedSlots, setOccupiedSlots] = useState<MeetingBookingByRoomVO[]>([]);
  const [syncCreateOnline, setSyncCreateOnline] = useState(false);

  const dateStr = toDateOnly(bookingDate);
  const startStr = toTimeHHMM(startTime);
  const endStr = toTimeHHMM(endTime);

  useEffect(() => {
    if (roomId <= 0 || !Number.isFinite(roomId)) return;
    listByRoom({ roomId, date: dateStr })
      .then((data) => setOccupiedSlots(Array.isArray(data) ? data : []))
      .catch(() => setOccupiedSlots([]));
  }, [roomId, dateStr]);

  const handleSubmit = useCallback(async () => {
    if (!title.trim()) {
      Alert.alert(t('common.tip'), t('meeting.fillSubject'));
      return;
    }
    if (roomId <= 0 || !Number.isFinite(roomId)) {
      Alert.alert(t('common.error'), t('meeting.invalidRoom'));
      return;
    }
    const startISO = toLocalISO(dateStr, startStr);
    const endISO = toLocalISO(dateStr, endStr);
    if (new Date(endISO) <= new Date(startISO)) {
      Alert.alert(t('common.tip'), t('meeting.endAfterStart'));
      return;
    }
    setSubmitting(true);
    try {
      await createBooking({
        roomId,
        title: title.trim(),
        startTime: startISO,
        endTime: endISO,
        remark: remark.trim() || undefined,
        syncCreateOnline: syncCreateOnline || undefined,
      });
      Alert.alert(t('meeting.bookSuccess'), '', [
        { text: t('common.confirm'), onPress: () => router.replace('/meeting') },
      ]);
    } catch (e: unknown) {
      Alert.alert(t('meeting.bookFailed'), getErrorMessage(e) || t('meeting.retryLater'));
    } finally {
      setSubmitting(false);
    }
  }, [roomId, title, remark, dateStr, startStr, endStr, syncCreateOnline, router, t]);

  return (
    <View style={styles.page}>
      {/* 统一的Header — 与汇报页面保持一致 */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerInner}>
          <TouchableOpacity
            onPress={() => router.back()}
            activeOpacity={0.5}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.backBtn}
          >
            <Text style={styles.backArrow}>{'‹'}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('meeting.bookTitle')}</Text>
          {/* 右侧占位，保持标题居中 */}
          <View style={styles.backBtn} />
        </View>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <View style={styles.field}>
          <Text style={styles.label}>{t('meeting.subjectLabel')} <Text style={styles.required}>*</Text></Text>
          <SafeTextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder={t('meeting.subjectPlaceholder')}
            placeholderTextColor={Theme.textPlaceholder}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>{t('meeting.dateLabel')}</Text>
          <Pressable style={styles.pickerBtn} onPress={() => setShowDatePicker(true)}>
            <Text style={styles.pickerBtnText}>{dateStr}</Text>
          </Pressable>
        </View>
        {occupiedSlots.length > 0 ? (
          <View style={styles.field}>
            <Text style={styles.label}>{t('meeting.occupiedLabel')}</Text>
            <View style={styles.occupiedList}>
              {occupiedSlots.map((b) => (
                <Text key={b.id} style={styles.occupiedItem}>
                  {formatSlotTime(b.startTime)}—{formatSlotTime(b.endTime)} {t(BOOKING_STATUS_KEYS[b.status] ?? '')} {b.title}
                  {b.bookerName ? `（${b.bookerName}）` : ''}
                </Text>
              ))}
            </View>
            <Text style={styles.occupiedHint}>{t('meeting.occupiedHint')}</Text>
          </View>
        ) : (
          <View style={styles.field}>
            <Text style={styles.availableHint}>{t('meeting.availableHint')}</Text>
          </View>
        )}
        <View style={styles.field}>
          <Text style={styles.label}>{t('meeting.startTimeLabel')}</Text>
          <Pressable style={styles.pickerBtn} onPress={() => setShowStartPicker(true)}>
            <Text style={styles.pickerBtnText}>{startStr}</Text>
          </Pressable>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>{t('meeting.endTimeLabel')}</Text>
          <Pressable style={styles.pickerBtn} onPress={() => setShowEndPicker(true)}>
            <Text style={styles.pickerBtnText}>{endStr}</Text>
          </Pressable>
        </View>
        <View style={styles.field}>
          <View style={styles.switchRow}>
            <Text style={styles.label}>{t('meeting.syncCreateOnline')}</Text>
            <Switch
              value={syncCreateOnline}
              onValueChange={setSyncCreateOnline}
              trackColor={{ false: '#e5e5e5', true: MEETING_TEAL }}
              thumbColor="#fff"
            />
          </View>
          <Text style={styles.switchHint}>{t('meeting.syncCreateOnlineHint')}</Text>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>{t('meeting.remarkLabel')}</Text>
          <SafeTextInput
            style={[styles.input, styles.textArea]}
            value={remark}
            onChangeText={setRemark}
            placeholder={t('meeting.remarkPlaceholder')}
            placeholderTextColor={Theme.textPlaceholder}
            multiline
            numberOfLines={3}
          />
        </View>
        <Pressable
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>{t('meeting.submit')}</Text>
          )}
        </Pressable>
      </ScrollView>

      <DatePickerSingleModal
        visible={showDatePicker}
        title={t('meeting.datePickerTitle')}
        value={bookingDate}
        minimumDate={new Date()}
        onConfirm={(d) => {
          setBookingDate(d);
          setShowDatePicker(false);
        }}
        onClose={() => setShowDatePicker(false)}
      />
      <TimePickerModalPlatform
        visible={showStartPicker}
        title={t('meeting.startTimePickerTitle')}
        value={{ hours: startTime.getHours(), minutes: startTime.getMinutes() }}
        onConfirm={({ hours, minutes }) => {
          const d = new Date(startTime);
          d.setHours(hours, minutes, 0, 0);
          setStartTime(d);
          setShowStartPicker(false);
        }}
        onClose={() => setShowStartPicker(false)}
      />
      <TimePickerModalPlatform
        visible={showEndPicker}
        title={t('meeting.endTimePickerTitle')}
        value={{ hours: endTime.getHours(), minutes: endTime.getMinutes() }}
        onConfirm={({ hours, minutes }) => {
          const d = new Date(endTime);
          d.setHours(hours, minutes, 0, 0);
          setEndTime(d);
          setShowEndPicker(false);
        }}
        onClose={() => setShowEndPicker(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  // 统一的Header样式 — 与汇报页面保持一致
  header: {
    backgroundColor: Theme.bgWhite,
  },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backArrow: {
    fontSize: 32,
    lineHeight: 34,
    color: Theme.textPrimary,
    fontWeight: '300',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: Theme.textPrimary,
  },
  body: { flex: 1 },
  bodyContent: { padding: rpx(24), paddingBottom: rpx(40) },
  field: { marginBottom: rpx(24) },
  label: { fontSize: rpx(28), color: Theme.textPrimary, marginBottom: rpx(12), fontWeight: '500' },
  required: { color: '#f5222d' },
  input: {
    backgroundColor: Theme.bgWhite,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Theme.border,
    borderRadius: rpx(8),
    padding: rpx(20),
    fontSize: rpx(28),
    color: Theme.textPrimary,
  },
  textArea: { minHeight: rpx(120), textAlignVertical: 'top' },
  pickerBtn: {
    backgroundColor: Theme.bgWhite,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Theme.border,
    borderRadius: rpx(8),
    padding: rpx(20),
  },
  pickerBtnText: { fontSize: rpx(28), color: Theme.textPrimary },
  occupiedList: { backgroundColor: '#fff3e0', borderRadius: rpx(8), padding: rpx(16), marginBottom: rpx(8) },
  occupiedItem: { fontSize: rpx(24), color: '#e65100', marginBottom: rpx(6) },
  occupiedHint: { fontSize: rpx(22), color: '#f57c00', fontWeight: '500' },
  availableHint: { fontSize: rpx(26), color: '#2e7d32', fontWeight: '500' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: rpx(8) },
  switchHint: { fontSize: rpx(22), color: Theme.textSecondary, marginTop: rpx(4) },
  submitBtn: {
    backgroundColor: MEETING_TEAL,
    borderRadius: rpx(8),
    padding: rpx(24),
    alignItems: 'center',
    marginTop: rpx(24),
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { fontSize: rpx(30), color: '#fff', fontWeight: '600' },
});
