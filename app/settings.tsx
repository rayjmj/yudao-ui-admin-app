/**
 * 设置页：顶部导航 + 设置列表 + 底部退出登录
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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';
import { clearAuth } from '@/src/store/auth';

const SETTING_ITEMS: { label: string }[] = [
  { label: '消息通知' },
  { label: '通用' },
  { label: '语言与地区' },
  { label: '了解国际化支持' },
];

const PRIVACY_ITEMS: { label: string }[] = [
  { label: '联系人权限' },
  { label: '个人信息与权限' },
  { label: '个人信息收集清单' },
  { label: '第三方信息共享清单' },
];

export default function SettingsScreen() {
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutSubmittedRef = useRef(false);

  const handleLogout = () => {
    if (logoutSubmittedRef.current || loggingOut) return;
    Alert.alert('确认退出', '确定要退出登录吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出',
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

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerInner}>
          <Pressable style={styles.backBtn} onPress={() => (router as { back?: () => void }).back?.()} hitSlop={12}>
            <Text style={styles.backArrow}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>设置</Text>
          <View style={styles.backBtn} />
        </View>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + rpx(32) }]}
        showsVerticalScrollIndicator={false}
      >
        {SETTING_ITEMS.map((item) => (
          <Pressable key={item.label} style={styles.row}>
            <Text style={styles.rowLabel}>{item.label}</Text>
            <IconFA name="angle-right" size={16} color={Theme.textPlaceholder} />
          </Pressable>
        ))}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionHeaderText}>隐私</Text>
        </View>
        {PRIVACY_ITEMS.map((item) => (
          <Pressable key={item.label} style={styles.row}>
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
            <Text style={styles.logoutText}>退出登录</Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Theme.bgPage,
  },
  header: {
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: rpx(16),
  },
  sectionHeader: {
    paddingVertical: rpx(8),
    paddingHorizontal: rpx(32),
    marginTop: rpx(12),
    backgroundColor: '#f0f0f0',
  },
  sectionHeaderText: {
    fontSize: rpx(26),
    color: Theme.textSecondary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rpx(28),
    paddingHorizontal: rpx(32),
    backgroundColor: Theme.bgWhite,
    marginBottom: StyleSheet.hairlineWidth,
  },
  rowLabel: {
    fontSize: rpx(30),
    color: Theme.textPrimary,
  },
  logoutBtn: {
    marginTop: rpx(24),
    paddingVertical: rpx(24),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.bgWhite,
  },
  logoutBtnPressed: {
    opacity: 0.8,
  },
  logoutText: {
    fontSize: rpx(32),
    fontWeight: '500',
    color: '#e64e4e',
  },
});
