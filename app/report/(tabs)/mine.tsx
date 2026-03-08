/**
 * 我的汇报 Tab — 我提交的 / 我收到的 入口
 */
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Theme, ReportTheme, rpx } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { IconFA } from '@/src/platform/IconFA';

export default function MineReportTab() {
  const { t } = useTranslation();
  const router = useAppRouter();

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <Pressable
          style={styles.menuItem}
          onPress={() => router.push('/report/my' as any)}
        >
          <View style={[styles.iconWrap, { backgroundColor: ReportTheme.primaryLight }]}>
            <IconFA name="arrow-circle-up" size={20} color={ReportTheme.primary} />
          </View>
          <Text style={styles.menuText}>{t('report.submitted')}</Text>
          <IconFA name="angle-right" size={18} color={Theme.textSecondary} />
        </Pressable>
        <View style={styles.menuDivider} />
        <Pressable
          style={styles.menuItem}
          onPress={() => router.push('/report/received' as any)}
        >
          <View style={[styles.iconWrap, { backgroundColor: '#BAE0FFCC' }]}>
            <IconFA name="arrow-circle-down" size={20} color={ReportTheme.primary} />
          </View>
          <Text style={styles.menuText}>{t('report.received')}</Text>
          <IconFA name="angle-right" size={18} color={Theme.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ReportTheme.bgPage, paddingTop: rpx(20) },
  card: {
    backgroundColor: Theme.bgWhite,
    marginHorizontal: rpx(20),
    borderRadius: rpx(16),
    overflow: 'hidden',
    shadowColor: ReportTheme.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(32),
    paddingHorizontal: rpx(28),
  },
  iconWrap: {
    width: rpx(68),
    height: rpx(68),
    borderRadius: rpx(12),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(20),
  },
  menuText: { flex: 1, fontSize: rpx(30), color: Theme.textPrimary },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Theme.border,
    marginLeft: rpx(116),
  },
});
