/**
 * 汇报模块 - Stack 导航
 * 包含底部 Tab 首页 + 子页面（写汇报、选择汇报对象、详情、列表等）
 * 子页面使用自定义 JS header，与 Tabs header 风格完全一致
 */
import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { ReportReceiverProvider } from '@/src/contexts/ReportReceiverContext';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme } from '@/constants/theme';

/** 自定义 JS Header — 和 Tabs 的 header 完全一致 */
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
        {/* 右侧占位，保持标题居中 */}
        <View style={styles.backBtn} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
});

export default function ReportLayout() {
  const { t } = useTranslation();
  return (
    <ReportReceiverProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="create/[templateId]"
          options={{
            headerShown: true,
            header: () => <CustomHeader title={t('report.write')} />,
          }}
        />
        <Stack.Screen
          name="select-receivers"
          options={{
            headerShown: true,
            header: () => <CustomHeader title={t('report.selectReceivers')} />,
          }}
        />
        <Stack.Screen
          name="detail/[id]"
          options={{
            headerShown: true,
            header: () => <CustomHeader title={t('report.detailTitle')} />,
          }}
        />
        <Stack.Screen
          name="my"
          options={{
            headerShown: true,
            header: () => <CustomHeader title={t('report.submitted')} />,
          }}
        />
        <Stack.Screen
          name="received"
          options={{
            headerShown: true,
            header: () => <CustomHeader title={t('report.received')} />,
          }}
        />
      </Stack>
    </ReportReceiverProvider>
  );
}
