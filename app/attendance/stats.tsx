/**
 * 我的统计 - 严格按企业微信截图：日统计仅上下班打卡+日期选择+时间点流程线；周/月为汇总卡片；无导出报表
 */
import React from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { Theme } from '@/constants/theme';
import { useAttendanceStats } from '@/src/hooks/attendance';
import {
  StatsDaySelector,
  StatsWeekMonthNav,
  StatsDayContent,
  StatsWeekMonthContent,
} from '@/src/components/attendance';
import { statsStyles } from '@/src/features/attendance/statsStyles';

export default function StatsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const {
    periodType,
    setPeriodType,
    cursor,
    loading,
    error,
    load,
    monthGrid,
    periodLabel,
    effectiveDayRecord,
    stats,
    prev,
    next,
    selectDay,
    showNextArrow,
  } = useAttendanceStats(t);

  const safeTop = insets.top;
  const weekMonthLabel =
    periodType === 'week'
      ? periodLabel
      : t('attendance.year', { y: cursor.getFullYear() }) + periodLabel;

  return (
    <View style={statsStyles.page}>
      <View style={[statsStyles.safeTop, { height: safeTop }]} />
      <View style={statsStyles.header}>
        <Pressable onPress={() => router.back()} style={statsStyles.headerBack} hitSlop={12}>
          <Text style={statsStyles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={statsStyles.headerTitle}>{t('attendance.headerStats')}</Text>
        <View style={statsStyles.headerRight} />
      </View>
      <View style={statsStyles.toolbar}>
        <Text style={statsStyles.yearText}>
          {periodType === 'day'
            ? t('attendance.yearMonth', { y: cursor.getFullYear(), m: cursor.getMonth() + 1 })
            : t('attendance.year', { y: cursor.getFullYear() })}
        </Text>
        <View style={statsStyles.segmented}>
          {(['day', 'week', 'month'] as const).map((p) => (
            <Pressable
              key={p}
              style={[statsStyles.segItem, periodType === p && statsStyles.segItemActive]}
              onPress={() => setPeriodType(p)}
            >
              <Text style={[statsStyles.segText, periodType === p && statsStyles.segTextActive]}>
                {p === 'day' ? t('attendance.day') : p === 'week' ? t('attendance.week') : t('attendance.month')}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {periodType === 'day' ? (
        <StatsDaySelector monthGrid={monthGrid} cursor={cursor} onSelectDay={selectDay} />
      ) : (
        <StatsWeekMonthNav
          label={weekMonthLabel}
          onPrev={prev}
          onNext={next}
          showNextArrow={showNextArrow}
        />
      )}

      {loading ? (
        <View style={statsStyles.centered}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : error ? (
        <View style={statsStyles.centered}>
          <Text style={statsStyles.errorText}>{error}</Text>
          <Pressable style={statsStyles.retryBtn} onPress={load}>
            <Text style={statsStyles.retryText}>{t('attendance.retry')}</Text>
          </Pressable>
        </View>
      ) : periodType === 'day' ? (
        <StatsDayContent item={effectiveDayRecord} t={t} />
      ) : (
        <StatsWeekMonthContent stats={stats} t={t} />
      )}
    </View>
  );
}
