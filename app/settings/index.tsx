/**
 * 设置首页：分组列表 + 退出登录
 */
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { clearAuth } from '@/src/store/auth';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutSubmittedRef = useRef(false);

  const SETTING_ITEMS: { label: string; route: string }[] = [
    { label: t('settings.notification'), route: '/settings/notification' },
    { label: t('settings.general'), route: '/settings/general' },
    { label: t('settings.account'), route: '/settings/account' },
    { label: t('settings.locale'), route: '/settings/locale' },
    { label: t('settings.i18nDoc'), route: '/settings/i18n-doc' },
  ];

  const PRIVACY_ITEMS: { label: string; route: string }[] = [
    { label: t('settings.contactsPermission'), route: '/agreement?type=privacy_contacts' },
    { label: t('settings.privacyInfo'), route: '/agreement?type=privacy_info' },
    { label: t('settings.privacyCollection'), route: '/agreement?type=privacy_collection' },
    { label: t('settings.privacyThirdParty'), route: '/agreement?type=privacy_third_party' },
  ];

  const handleLogout = () => {
    if (logoutSubmittedRef.current || loggingOut) return;
    Alert.alert(t('settings.logoutConfirm'), t('settings.logoutMessage'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('settings.logout'),
        style: 'destructive',
        onPress: async () => {
          if (logoutSubmittedRef.current) return;
          logoutSubmittedRef.current = true;
          setLoggingOut(true);
          try {
            await clearAuth();
            router.replace('/login');
          } catch {
            router.replace('/login');
          } finally {
            setLoggingOut(false);
            logoutSubmittedRef.current = false;
          }
        },
      },
    ]);
  };

  const handlePress = (route: string) => {
    if (route === '/settings/i18n-doc') {
      Linking.canOpenURL('https://doc.i18n-pro.com/').then((supported) => {
        if (supported) Linking.openURL('https://doc.i18n-pro.com/');
      });
      return;
    }
    try {
      // 协议页使用 pathname+params 形式，避免 query 解析问题导致崩溃
      if (route.startsWith('/agreement?')) {
        const match = route.match(/[?&]type=([^&]+)/);
        const type = match ? decodeURIComponent(match[1]) : 'software_agreement';
        router.push({ pathname: '/agreement', params: { type } } as any);
      } else {
        router.push(route as any);
      }
    } catch (e) {
      __DEV__ && console.warn('[Settings] handlePress error:', e);
      Alert.alert(t('settings.tip'), t('settings.pageNavFailed'));
    }
  };

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerInner}>
          <Pressable style={styles.backBtn} onPress={() => (router as { back?: () => void }).back?.()} hitSlop={12}>
            <Text style={styles.backArrow}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>{t('settings.title')}</Text>
          <View style={styles.backBtn} />
        </View>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + rpx(32) }]}
        showsVerticalScrollIndicator={false}
      >
        {SETTING_ITEMS.map((item) => (
          <Pressable
            key={item.label}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => handlePress(item.route)}
          >
            <Text style={styles.rowLabel}>{item.label}</Text>
            <IconFA name="angle-right" size={16} color={Theme.textPlaceholder} />
          </Pressable>
        ))}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionHeaderText}>{t('settings.privacy')}</Text>
        </View>
        {PRIVACY_ITEMS.map((item) => (
          <Pressable
            key={item.label}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => handlePress(item.route)}
          >
            <Text style={styles.rowLabel}>{item.label}</Text>
            <IconFA name="angle-right" size={16} color={Theme.textPlaceholder} />
          </Pressable>
        ))}
        <Pressable
          style={({ pressed }) => [styles.logoutBtn, pressed && styles.logoutBtnPressed]}
          onPress={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? (
            <ActivityIndicator size="small" color="#e64e4e" />
          ) : (
            <Text style={styles.logoutText}>{t('settings.logout')}</Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  header: { backgroundColor: Theme.bgWhite, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Theme.border },
  headerInner: { height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  backBtn: { width: 32, alignItems: 'flex-start', justifyContent: 'center' },
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: rpx(16) },
  sectionHeader: {
    paddingVertical: rpx(8),
    paddingHorizontal: rpx(32),
    marginTop: rpx(12),
    backgroundColor: '#f0f0f0',
  },
  sectionHeaderText: { fontSize: rpx(26), color: Theme.textSecondary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(28),
    paddingHorizontal: rpx(32),
    backgroundColor: Theme.bgWhite,
    marginBottom: StyleSheet.hairlineWidth,
  },
  rowPressed: { opacity: 0.7 },
  rowLabel: { fontSize: rpx(30), color: Theme.textPrimary },
  logoutBtn: {
    marginTop: rpx(24),
    paddingVertical: rpx(24),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.bgWhite,
  },
  logoutBtnPressed: { opacity: 0.8 },
  logoutText: { fontSize: rpx(32), fontWeight: '500', color: '#e64e4e' },
});
