/**
 * 通用设置：清除缓存、检查更新、版本信息、会议最小化偏好
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  Switch,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { clearAppCache, getCacheSize } from '@/src/utils/cacheSize';
import { clearImCache } from '@/src/services/im/imCache';
import { config } from '@/src/config';
import Constants from 'expo-constants';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';

export default function GeneralSettingsScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [cacheSize, setCacheSize] = useState<string>(t('settingsGeneral.calculating'));
  const [clearing, setClearing] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const meetingCtx = useMeetingContextOptional();

  const loadCacheSize = useCallback(async () => {
    try {
      const size = await getCacheSize();
      setCacheSize(size);
    } catch {
      setCacheSize('0 B');
    }
  }, []);

  useEffect(() => {
    loadCacheSize();
  }, [loadCacheSize]);

  const handleClearCache = () => {
    Alert.alert(t('settingsGeneral.clearCache'), t('settingsGeneral.confirmClearCache'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('settingsGeneral.clear'),
        onPress: async () => {
          setClearing(true);
          try {
            await clearAppCache();
            await loadCacheSize();
          } catch {
            Alert.alert(t('settings.tip'), t('settingsGeneral.clearFailed'));
          } finally {
            setClearing(false);
          }
        },
      },
    ]);
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      Alert.alert(t('settings.tip'), t('settingsGeneral.alreadyLatest'));
    } finally {
      setCheckingUpdate(false);
    }
  };

  const version = (Constants.expoConfig as Record<string, unknown> | null)?.version as string
    ?? (Constants.manifest as Record<string, unknown> | null)?.version as string
    ?? '1.0.0';

  return (
    <View style={styles.page}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + rpx(32) }]}
        showsVerticalScrollIndicator={false}
      >
        {Platform.OS === 'android' && meetingCtx && (
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{t('im.minimizePreferSystemPip')}</Text>
            <Switch
              value={meetingCtx.preferSystemPiP}
              onValueChange={meetingCtx.setPreferSystemPiP}
              trackColor={{ false: '#ccc', true: Theme.primary + '80' }}
              thumbColor={meetingCtx.preferSystemPiP ? Theme.primary : '#f4f3f4'}
            />
          </View>
        )}
        <Pressable
          style={styles.row}
          onPress={handleClearCache}
          disabled={clearing}
        >
          <Text style={styles.rowLabel}>{t('settingsGeneral.clearCache')}</Text>
          {clearing ? (
            <ActivityIndicator size="small" color={Theme.primary} />
          ) : (
            <View style={styles.rowRight}>
              <Text style={styles.rowValue}>{cacheSize}</Text>
              <IconFA name="angle-right" size={16} color={Theme.textPlaceholder} />
            </View>
          )}
        </Pressable>

        <Pressable
          style={styles.row}
          onPress={handleCheckUpdate}
          disabled={checkingUpdate}
        >
          <Text style={styles.rowLabel}>{t('settingsGeneral.checkUpdate')}</Text>
          {checkingUpdate ? (
            <ActivityIndicator size="small" color={Theme.primary} />
          ) : (
            <IconFA name="angle-right" size={16} color={Theme.textPlaceholder} />
          )}
        </Pressable>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{config.APP_NAME} v{version}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: rpx(16) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(28),
    paddingHorizontal: rpx(32),
    backgroundColor: Theme.bgWhite,
    marginBottom: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: rpx(30), color: Theme.textPrimary },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowValue: { fontSize: rpx(28), color: Theme.textSecondary },
  footer: {
    marginTop: rpx(48),
    alignItems: 'center',
  },
  footerText: {
    fontSize: rpx(24),
    color: Theme.textPlaceholder,
  },
});
