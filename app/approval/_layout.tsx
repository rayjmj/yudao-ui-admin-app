import React from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApprovalSelectProvider } from '@/src/contexts/ApprovalSelectContext';
import { ApprovalApplicantFilterProvider } from '@/src/contexts/ApprovalApplicantFilterContext';
import { Theme } from '@/constants/theme';

// 发起页不显示任何 Stack 标题栏，避免出现 "create" 和顶部空白
function EmptyHeader() {
  return <View style={{ height: 0 }} />;
}

/** 自定义返回键（与汇报等页面一致，无白圈背景） */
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
  backBtn: { width: 32, alignItems: 'flex-start', justifyContent: 'center' },
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
});

export default function ApprovalLayout() {
  const { t } = useTranslation();
  return (
    <ApprovalSelectProvider>
      <ApprovalApplicantFilterProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="[id]" options={{ headerShown: false }} />
          <Stack.Screen
            name="create"
            options={{
              headerShown: true,
              header: EmptyHeader,
              title: '',
              headerBackVisible: false,
              headerShadowVisible: false,
            }}
          />
          <Stack.Screen
            name="select-approvers"
            options={{
              headerShown: true,
              header: () => <CustomHeader title={t('approval.selectApprovers.title')} />,
            }}
          />
          <Stack.Screen
            name="select-applicant"
            options={{
              headerShown: true,
              header: () => <CustomHeader title={t('approval.selectApplicant.title')} />,
            }}
          />
        </Stack>
      </ApprovalApplicantFilterProvider>
    </ApprovalSelectProvider>
  );
}
