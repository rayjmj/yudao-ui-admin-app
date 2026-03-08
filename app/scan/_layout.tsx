/**
 * 扫一扫 — 与其他二级页一致：白底 header + 左箭头返回
 */
import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme } from '@/constants/theme';

function CustomHeader({ title }: { title: string }) {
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
});

export default function ScanLayout() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#000' },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerShown: true,
          header: () => <CustomHeader title={t('scan.title')} />,
        }}
      />
    </Stack>
  );
}
