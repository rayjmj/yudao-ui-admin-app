/**
 * 设置模块 Stack 布局：统一 header 风格
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { Theme } from '@/constants/theme';

function SettingsHeader({ title }: { title: string }) {
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  return (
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
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={styles.backBtn} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
});

export default function SettingsLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen
        name="notification"
        options={{
          headerShown: true,
          header: () => <SettingsHeader title={t('settings.notification')} />,
        }}
      />
      <Stack.Screen
        name="general"
        options={{
          headerShown: true,
          header: () => <SettingsHeader title={t('settings.general')} />,
        }}
      />
      <Stack.Screen
        name="account"
        options={{
          headerShown: true,
          header: () => <SettingsHeader title={t('settings.account')} />,
        }}
      />
      <Stack.Screen
        name="change-password"
        options={{
          headerShown: true,
          header: () => <SettingsHeader title={t('account.changePassword')} />,
        }}
      />
      <Stack.Screen
        name="update-mobile"
        options={{
          headerShown: true,
          header: () => <SettingsHeader title={t('updateMobile.title')} />,
        }}
      />
      <Stack.Screen
        name="locale"
        options={{
          headerShown: true,
          header: () => <SettingsHeader title={t('locale.title')} />,
        }}
      />
    </Stack>
  );
}
