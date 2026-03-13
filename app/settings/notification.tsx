/**
 * 消息通知设置：推送总开关、声音/震动、各业务线推送细分、来电自动拒接
 */
import { Theme, rpx } from '@/constants/theme';
import { syncNotificationChannelFromPreferences } from '@/src/utils/notificationSetup';
import { getAutoRejectWhenBusy, setAutoRejectWhenBusy } from '@/src/utils/autoRejectSetting';
import {
  DEFAULT_PUSH_PREFERENCES,
  getPushPreferences,
  setPushPreferences,
  type PushPreferences,
} from '@/src/utils/pushPreferences';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type SettingRow = {
  key: keyof PushPreferences;
  labelKey: string;
  subLabelKey?: string;
};

const REMIND_ROW_KEYS: { key: keyof PushPreferences; labelKey: string }[] = [
  { key: 'sound', labelKey: 'notification.sound' },
  { key: 'vibration', labelKey: 'notification.vibration' },
];

const PUSH_ROW_KEYS: { key: keyof PushPreferences; labelKey: string; subLabelKey: string }[] = [
  { key: 'im', labelKey: 'notification.im', subLabelKey: 'notification.imSub' },
  { key: 'approval', labelKey: 'notification.approval', subLabelKey: 'notification.approvalSub' },
  { key: 'attendance', labelKey: 'notification.attendance', subLabelKey: 'notification.attendanceSub' },
  { key: 'reportReceived', labelKey: 'notification.reportReceived', subLabelKey: 'notification.reportReceivedSub' },
  { key: 'reportCommented', labelKey: 'notification.reportCommented', subLabelKey: 'notification.reportCommentedSub' },
  { key: 'meetingRemind', labelKey: 'notification.meetingRemind', subLabelKey: 'notification.meetingRemindSub' },
  { key: 'announcementNews', labelKey: 'notification.announcementNews', subLabelKey: 'notification.announcementNewsSub' },
];

type OutlinedSwitchProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
};

function OutlinedSwitch({ value, onValueChange, disabled }: OutlinedSwitchProps) {
  return (
    <Pressable
      onPress={() => {
        if (!disabled) {
          onValueChange(!value);
        }
      }}
      style={[
        styles.switchOutline,
        value && styles.switchOutlineOn,
        disabled && styles.switchOutlineDisabled,
      ]}
      hitSlop={rpx(10)}
    >
      <View style={[styles.switchThumb, value ? styles.switchThumbOn : styles.switchThumbOff]} />
    </Pressable>
  );
}

export default function NotificationSettingsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<PushPreferences>(DEFAULT_PUSH_PREFERENCES);
  const [autoRejectWhenBusy, setAutoRejectWhenBusyState] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, autoReject] = await Promise.all([
        getPushPreferences(),
        getAutoRejectWhenBusy(),
      ]);
      setPrefs(p);
      setAutoRejectWhenBusyState(autoReject);
    } catch {
      setPrefs(DEFAULT_PUSH_PREFERENCES);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updatePref = useCallback(
    async <K extends keyof PushPreferences>(key: K, value: PushPreferences[K]) => {
      const next = { ...prefs, [key]: value };
      setPrefs(next);
      try {
        const { apiOk } = await setPushPreferences(next);
        if (!apiOk) {
          Alert.alert(t('settings.tip'), t('notification.saveFailed'));
        } else if (['sound', 'vibration'].includes(key)) {
          syncNotificationChannelFromPreferences();
        }
      } catch {
        setPrefs(prefs);
        Alert.alert(t('settings.tip'), t('notification.saveFailed'));
      }
    },
    [prefs, t]
  );

  const handleAutoRejectToggle = useCallback(
    async (value: boolean) => {
      setAutoRejectWhenBusyState(value);
      try {
        await setAutoRejectWhenBusy(value);
      } catch {
        setAutoRejectWhenBusyState(!value);
      }
    },
    []
  );

  const handleMasterToggle = useCallback(
    async (value: boolean) => {
      const next = { ...prefs, enabled: value };
      setPrefs(next);
      try {
        const { apiOk } = await setPushPreferences(next);
        if (!apiOk) {
          Alert.alert(t('settings.tip'), t('notification.saveFailed'));
        }
      } catch {
        setPrefs(prefs);
        Alert.alert(t('settings.tip'), t('notification.saveFailed'));
      }
    },
    [prefs, t]
  );

  if (!loaded) return null;

  return (
    <View style={styles.page}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + rpx(32) }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>{t('notification.pushNotification')}</Text>
          </View>
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>{t('notification.pushNotification')}</Text>
              <OutlinedSwitch value={prefs.enabled} onValueChange={handleMasterToggle} />
            </View>
            <Text style={styles.rowHint}>{t('notification.pushHint')}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>{t('notification.remindMethod')}</Text>
          </View>
          <View style={styles.card}>
            {REMIND_ROW_KEYS.map((r) => (
              <View
                key={r.key}
                style={[styles.row, !prefs.enabled && styles.rowDisabled]}
                pointerEvents={prefs.enabled ? 'auto' : 'none'}
              >
                <Text
                  style={[styles.rowLabel, !prefs.enabled && styles.rowLabelDisabled]}
                >
                  {t(r.labelKey)}
                </Text>
                <OutlinedSwitch
                  value={prefs[r.key] as boolean}
                  onValueChange={(v) => updatePref(r.key, v)}
                  disabled={!prefs.enabled}
                />
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>{t('notification.messageType')}</Text>
          </View>
          <View style={styles.card}>
            {PUSH_ROW_KEYS.map((r) => (
              <View
                key={r.key}
                style={[styles.row, !prefs.enabled && styles.rowDisabled]}
                pointerEvents={prefs.enabled ? 'auto' : 'none'}
              >
                <View style={styles.rowLabelWrap}>
                  <Text
                    style={[styles.rowLabel, !prefs.enabled && styles.rowLabelDisabled]}
                  >
                    {t(r.labelKey)}
                  </Text>
                  <Text style={styles.rowSubLabel}>{t(r.subLabelKey)}</Text>
                </View>
                <OutlinedSwitch
                  value={prefs[r.key] as boolean}
                  onValueChange={(v) => updatePref(r.key, v)}
                  disabled={!prefs.enabled}
                />
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>{t('notification.incomingCallSection')}</Text>
          </View>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowLabelWrap}>
                <Text style={styles.rowLabel}>{t('notification.autoRejectWhenBusy')}</Text>
                <Text style={styles.rowSubLabel}>{t('notification.autoRejectWhenBusySub')}</Text>
              </View>
              <OutlinedSwitch
                value={autoRejectWhenBusy}
                onValueChange={handleAutoRejectToggle}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: rpx(16) },
  section: { marginBottom: rpx(24) },
  sectionHeader: {
    paddingVertical: rpx(8),
    paddingHorizontal: rpx(32),
    marginBottom: rpx(4),
  },
  sectionHeaderText: { fontSize: rpx(26), color: Theme.textSecondary },
  card: {
    backgroundColor: Theme.bgWhite,
    marginHorizontal: rpx(32),
    borderRadius: rpx(12),
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  rowLabelWrap: { flex: 1, marginRight: rpx(16) },
  rowLabel: { fontSize: rpx(30), color: Theme.textPrimary },
  rowLabelDisabled: { color: Theme.textSecondary },
  rowSubLabel: { fontSize: rpx(24), color: Theme.textSecondary, marginTop: rpx(4) },
  rowHint: { fontSize: rpx(24), color: Theme.textSecondary, paddingHorizontal: rpx(32), paddingBottom: rpx(16) },
  rowDisabled: {
    opacity: 0.6,
  },
  switchOutline: {
    width: rpx(88),
    height: rpx(48),
    borderRadius: rpx(24),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#d9d9d9',
    backgroundColor: '#f2f3f5',
    justifyContent: 'center',
  },
  switchOutlineOn: {
    borderColor: Theme.primary,
    backgroundColor: Theme.bgWhite,
  },
  switchOutlineDisabled: {
    opacity: 0.6,
  },
  switchThumb: {
    width: rpx(40),
    height: rpx(40),
    borderRadius: rpx(20),
    backgroundColor: '#ffffff',
  },
  switchThumbOff: {
    alignSelf: 'flex-start',
    marginLeft: rpx(4),
  },
  switchThumbOn: {
    alignSelf: 'flex-end',
    marginRight: rpx(4),
    backgroundColor: Theme.primary,
  },
});
