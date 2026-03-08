/**
 * 我的统计 - 严格按企业微信截图：日统计仅上下班打卡+日期选择+时间点流程线；周/月为汇总卡片；无导出报表
 */
import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { Theme, rpx } from '@/constants/theme';
import {
  getMyAttendanceStat,
  type MyStatSummary,
  type AttendanceDailyItem,
} from '@/src/services/attendance/daily';
import { getAttendanceToday } from '@/src/services/attendance/record';

type PeriodType = 'day' | 'week' | 'month';

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function formatMonth(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 取 ISO 时间的 HH:mm */
function formatTimeHm(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const h = d.getHours();
    const m = d.getMinutes();
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

/** 根据上班、下班打卡时间计算工时（小时，保留一位小数） */
function calcWorkHoursFromTimes(checkInTime?: string, checkOutTime?: string): number {
  if (!checkInTime || !checkOutTime) return 0;
  try {
    const start = new Date(checkInTime).getTime();
    const end = new Date(checkOutTime).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
    return Math.round((end - start) / (1000 * 60 * 60) * 10) / 10;
  } catch {
    return 0;
  }
}

function getWeekRange(d: Date): { start: Date; end: Date } {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const start = new Date(d);
  start.setDate(d.getDate() + diff);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/** 某月日历格：第一行 日～六，之后每行 7 格，空位为 null，日期为 1-31 */
function getMonthCalendarGrid(year: number, month: number): (number | null)[][] {
  const first = new Date(year, month - 1, 1);
  const firstWeekday = first.getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const flat: (number | null)[] = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const rows: (number | null)[][] = [];
  for (let i = 0; i < flat.length; i += 7) {
    rows.push(flat.slice(i, i + 7));
  }
  return rows;
}

function getDatesInRange(start: Date, end: Date): string[] {
  const out: string[] = [];
  const cur = new Date(start);
  while (cur <= end) {
    out.push(formatDateKey(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

/** 上班状态文案：0=正常 1=迟到 3=缺卡 4=补卡 */
function checkInStatusText(status: number, hasTime: boolean, t: (k: string) => string): string {
  if (!hasTime || status === 3) return t('attendance.notChecked');
  if (status === 0) return t('attendance.checked');
  if (status === 1) return t('attendance.statusLate');
  if (status === 4) return t('attendance.statusCorrection');
  return t('attendance.checked');
}

/** 下班状态文案：0=正常 2=早退 3=缺卡 4=补卡 */
function checkOutStatusText(status: number, hasTime: boolean, t: (k: string) => string): string {
  if (!hasTime || status === 3) return t('attendance.notChecked');
  if (status === 0) return t('attendance.checked');
  if (status === 2) return t('attendance.statusEarly');
  if (status === 4) return t('attendance.statusCorrection');
  return t('attendance.checked');
}

function aggregateFromDailyList(
  list: AttendanceDailyItem[]
): {
  normalDays: number;
  abnormalDays: number;
  lateTimes: number;
  earlyTimes: number;
  absentTimes: number;
  leaveDays: number;
  tripDays: number;
  overtimeMinutes: number;
  outsideCount: number;
} {
  let normalDays = 0;
  let lateTimes = 0;
  let earlyTimes = 0;
  let absentTimes = 0;
  let leaveDays = 0;
  let tripDays = 0;
  let overtimeMinutes = 0;
  let outsideCount = 0;
  const seen = new Set<string>();
  for (const item of list) {
    const key = item.attendanceDate;
    if (seen.has(key)) continue;
    seen.add(key);
    if (item.result === 0) normalDays += 1;
    if (item.checkInStatus === 1) lateTimes += 1;
    if (item.checkOutStatus === 2) earlyTimes += 1;
    if (item.checkInStatus === 3 || item.checkOutStatus === 3) absentTimes += 1;
    if (item.result === 3) leaveDays += 1;
    if (item.result === 4) tripDays += 1;
    overtimeMinutes += Math.round((item.overtimeHours || 0) * 60);
    outsideCount += item.outsideCount || 0;
  }
  const totalDays = list.length ? new Set(list.map((x) => x.attendanceDate)).size : 0;
  return {
    normalDays,
    abnormalDays: totalDays - normalDays,
    lateTimes,
    earlyTimes,
    absentTimes,
    leaveDays,
    tripDays,
    overtimeMinutes,
    outsideCount,
  };
}


export default function StatsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const [periodType, setPeriodType] = useState<PeriodType>('day');
  const [cursor, setCursor] = useState(() => new Date());
  const [data, setData] = useState<MyStatSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** 当选中「今天」且日汇总无数据时，用今日打卡接口补全的虚拟日记录 */
  const [todayFallback, setTodayFallback] = useState<AttendanceDailyItem | null>(null);

  const monthStr = useMemo(() => formatMonth(cursor), [cursor]);
  const todayKey = useMemo(() => formatDateKey(new Date()), []);
  const isViewingToday = periodType === 'day' && formatDateKey(cursor) === todayKey;

  /** 根据当前视图类型与 cursor 计算需要加载的月份（周视图跨月时需加载两个月） */
  const monthsToLoad = useMemo((): string[] => {
    if (periodType === 'day' || periodType === 'month') {
      return [formatMonth(cursor)];
    }
    const { start, end } = getWeekRange(cursor);
    const startMonth = formatMonth(start);
    const endMonth = formatMonth(end);
    return startMonth === endMonth ? [startMonth] : [startMonth, endMonth];
  }, [periodType, cursor]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.all(
        monthsToLoad.map((m) => getMyAttendanceStat({ month: m }))
      );
      if (results.length === 1) {
        setData(results[0]);
      } else {
        const merged: MyStatSummary = {
          ...results[0],
          dailyList: results.flatMap((r) => r.dailyList ?? []),
        };
        setData(merged);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('attendance.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [monthsToLoad, t]);

  React.useEffect(() => {
    load();
  }, [load]);

  const monthGrid = useMemo(
    () => getMonthCalendarGrid(cursor.getFullYear(), cursor.getMonth() + 1),
    [cursor]
  );
  const periodLabel = useMemo(() => {
    if (periodType === 'week') {
      const { start, end } = getWeekRange(cursor);
      return `${start.getMonth() + 1}月${start.getDate()}日-${end.getMonth() + 1}月${end.getDate()}日`;
    }
    if (periodType === 'month') return `${cursor.getMonth() + 1}月`;
    return '';
  }, [periodType, cursor]);

  const filteredList = useMemo(() => {
    if (!data?.dailyList) return [];
    if (periodType === 'day') {
      const key = formatDateKey(cursor);
      return data.dailyList.filter((x) => x.attendanceDate === key);
    }
    if (periodType === 'week') {
      const { start, end } = getWeekRange(cursor);
      const keys = getDatesInRange(start, end);
      return data.dailyList.filter((x) => keys.includes(x.attendanceDate));
    }
    return data.dailyList;
  }, [data, periodType, cursor]);

  const dayRecord = useMemo((): AttendanceDailyItem | null => {
    if (periodType !== 'day' || !data?.dailyList) return null;
    const key = formatDateKey(cursor);
    return data.dailyList.find((x) => x.attendanceDate === key) ?? null;
  }, [periodType, data, cursor]);

  // 当查看「今天」且日汇总无该日时，用今日打卡接口补全，保证打完卡立即在统计页可见
  React.useEffect(() => {
    if (!isViewingToday) {
      setTodayFallback(null);
      return;
    }
    if (dayRecord != null) {
      setTodayFallback(null);
      return;
    }
    let cancelled = false;
    getAttendanceToday()
      .then((today) => {
        if (cancelled) return;
        const records = today?.records ?? [];
        const checkIn = records.find((r) => r.type === 1);
        const checkOut = records.find((r) => r.type === 2);
        const workHours = calcWorkHoursFromTimes(checkIn?.checkTime, checkOut?.checkTime);
        const synthetic: AttendanceDailyItem = {
          id: 0,
          userId: 0,
          groupId: 0,
          shiftId: 0,
          attendanceDate: todayKey,
          checkInTime: checkIn?.checkTime,
          checkInStatus: checkIn != null ? (checkIn.status ?? 0) : 3,
          checkOutTime: checkOut?.checkTime,
          checkOutStatus: checkOut != null ? (checkOut.status ?? 0) : 3,
          workHours,
          overtimeHours: 0,
          outsideCount: records.filter((r) => r.type === 3).length,
          result: 0,
          confirmed: false,
        };
        setTodayFallback(synthetic);
      })
      .catch(() => setTodayFallback(null));
    return () => {
      cancelled = true;
    };
  }, [isViewingToday, dayRecord, todayKey]);

  /** 日视图实际使用的记录：优先日汇总，无则用今日打卡补全 */
  const effectiveDayRecord = dayRecord ?? (isViewingToday ? todayFallback : null);

  const stats = useMemo(() => {
    if (periodType === 'month' && data) {
      return {
        normalDays: data.normalDays ?? 0,
        abnormalDays: Math.max(0, (data.attendedDays ?? 0) - (data.normalDays ?? 0)),
        lateTimes: data.lateTimes ?? 0,
        earlyTimes: data.earlyTimes ?? 0,
        absentTimes: data.absentTimes ?? 0,
        leaveDays: data.leaveDays ?? 0,
        tripDays: data.tripDays ?? 0,
        overtimeMinutes: Math.round((data.overtimeHours ?? 0) * 60),
        outsideCount: data.dailyList?.reduce((s, i) => s + (i.outsideCount ?? 0), 0) ?? 0,
      };
    }
    return aggregateFromDailyList(filteredList);
  }, [periodType, data, filteredList]);

  const prev = useCallback(() => {
    const next = new Date(cursor);
    if (periodType === 'week') next.setDate(next.getDate() - 7);
    else next.setMonth(next.getMonth() - 1);
    setCursor(next);
  }, [cursor, periodType]);

  const next = useCallback(() => {
    const next = new Date(cursor);
    if (periodType === 'week') next.setDate(next.getDate() + 7);
    else next.setMonth(next.getMonth() + 1);
    setCursor(next);
  }, [cursor, periodType]);

  const selectDay = useCallback((dayNum: number) => {
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth(), dayNum));
  }, [cursor]);

  const safeTop = insets.top;

  const renderDaySelector = () => (
    <>
      <View style={styles.weekdayRow}>
        {WEEKDAY_LABELS.map((w) => (
          <Text key={w} style={styles.weekdayCell}>{w}</Text>
        ))}
      </View>
      <View style={styles.monthGridWrap}>
        {monthGrid.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.monthGridRow}>
            {row.map((dayNum, colIdx) => {
              if (dayNum === null) {
                return <View key={colIdx} style={styles.monthDayCell} />;
              }
              const selected = cursor.getDate() === dayNum;
              return (
                <Pressable
                  key={colIdx}
                  style={[styles.monthDayCell, selected && styles.dayCellSelected]}
                  onPress={() => selectDay(dayNum)}
                >
                  <Text style={[styles.monthDayNum, selected && styles.dayCellNumSelected]}>{dayNum}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </>
  );

  const showNextArrow = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (periodType === 'week') {
      const { end } = getWeekRange(cursor);
      const nextWeekStart = new Date(end);
      nextWeekStart.setDate(nextWeekStart.getDate() + 1);
      nextWeekStart.setHours(0, 0, 0, 0);
      return nextWeekStart <= today;
    }
    if (periodType === 'month') {
      const nextMonthFirst = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      return nextMonthFirst <= today;
    }
    return true;
  }, [periodType, cursor]);

  const renderWeekMonthNav = () => (
    <View style={styles.dateNav}>
      <Pressable onPress={prev} style={styles.navBtn} hitSlop={12}>
        <Text style={styles.navArrow}>{'‹'}</Text>
      </Pressable>
      <Text style={styles.dateLabel}>{periodType === 'week' ? periodLabel : t('attendance.year', { y: cursor.getFullYear() }) + periodLabel}</Text>
      {showNextArrow ? (
        <Pressable onPress={next} style={styles.navBtn} hitSlop={12}>
          <Text style={styles.navArrow}>{'›'}</Text>
        </Pressable>
      ) : (
        <View style={styles.navBtn} />
      )}
    </View>
  );

  const renderDayContent = () => {
    const item = effectiveDayRecord;
    const workHoursNum = Number(item?.workHours ?? 0);
    const workHours = workHoursNum > 0 ? workHoursNum.toFixed(1) : '-';
    const checkInTime = item?.checkInTime ? formatTimeHm(item.checkInTime) : '';
    const checkOutTime = item?.checkOutTime ? formatTimeHm(item.checkOutTime) : '';
    const notCheckedStr = t('attendance.notChecked');
    const inStatus = item ? checkInStatusText(item.checkInStatus, !!item.checkInTime, t) : notCheckedStr;
    const outStatus = item ? checkOutStatusText(item.checkOutStatus, !!item.checkOutTime, t) : notCheckedStr;
    const inAbnormal = inStatus === notCheckedStr || item?.checkInStatus === 1 || item?.checkInStatus === 3;
    const outAbnormal = outStatus === notCheckedStr || item?.checkOutStatus === 2 || item?.checkOutStatus === 3;

    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle}>{workHours === '-' ? t('attendance.workTitleNoHours') : t('attendance.workTitle', { h: workHours })}</Text>
          </View>
          <Text style={styles.ruleHint}>{t('attendance.ruleHint')}</Text>
          <View style={styles.timeline}>
            <View style={styles.timelineLeftCol}>
              <View style={styles.timelineDot} />
              <View style={styles.timelineLine} />
              <View style={styles.timelineDot} />
            </View>
            <View style={styles.timelineRightCol}>
              <View style={styles.timelineBlock}>
                <Text style={styles.timelineTime}>{checkInTime || '-'} {t('attendance.checkIn')}</Text>
                <Text style={[styles.timelineStatus, inAbnormal && styles.timelineStatusRed]}>{inStatus}</Text>
              </View>
              <View style={styles.timelineBlock}>
                <Text style={styles.timelineTime}>{checkOutTime || '-'} {t('attendance.checkOut')}</Text>
                <Text style={[styles.timelineStatus, outAbnormal && styles.timelineStatusRed]}>{outStatus}</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    );
  };

  const renderWeekMonthContent = () => (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>{t('attendance.workTitleNoHours')}</Text>
        </View>
        <View style={styles.ringWrap}>
          <View style={styles.ringLegend}>
            <View style={[styles.ringDot, { backgroundColor: '#07c160' }]} />
            <Text style={styles.ringLabel}>{t('attendance.normalDays', { n: stats.normalDays })}</Text>
          </View>
          <View style={styles.ringLegend}>
            <View style={[styles.ringDot, { backgroundColor: '#ee0a24' }]} />
            <Text style={styles.ringLabel}>{t('attendance.abnormalDays', { n: stats.abnormalDays })}</Text>
          </View>
        </View>
        <View style={styles.rowLabels}>
          <Text style={styles.rowItem}>{t('attendance.lateCount')}</Text>
          <Text style={styles.rowItem}>{t('attendance.earlyCount')}</Text>
          <Text style={styles.rowItem}>{t('attendance.absentCount')}</Text>
          <Text style={styles.rowItem}>{t('attendance.absentWorkCount')}</Text>
          <Text style={styles.rowItem}>{t('attendance.otherAbnormalCount')}</Text>
        </View>
        <View style={styles.rowValues}>
          <Text style={styles.rowVal}>{stats.lateTimes}</Text>
          <Text style={styles.rowVal}>{stats.earlyTimes}</Text>
          <Text style={styles.rowVal}>{stats.absentTimes}</Text>
          <Text style={styles.rowVal}>0</Text>
          <Text style={styles.rowVal}>0</Text>
        </View>
      </View>
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>{t('attendance.leaveCount')}</Text>
        </View>
        <View style={styles.rowLabels}>
          <Text style={styles.rowItem}>{t('attendance.leaveItem')}</Text>
          <Text style={styles.rowItem}>{t('attendance.correctionItem')}</Text>
          <Text style={styles.rowItem}>{t('attendance.outsideItem')}</Text>
          <Text style={styles.rowItem}>{t('attendance.tripItem')}</Text>
          <Text style={styles.rowItem}>{t('attendance.statusOutside')}</Text>
        </View>
        <View style={styles.rowValues}>
          <Text style={styles.rowVal}>{stats.leaveDays}</Text>
          <Text style={styles.rowVal}>-</Text>
          <Text style={styles.rowVal}>-</Text>
          <Text style={styles.rowVal}>{stats.tripDays}</Text>
          <Text style={styles.rowVal}>-</Text>
        </View>
      </View>
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>{t('attendance.overtimeMinutes')}</Text>
        </View>
        <Text style={styles.singleVal}>{stats.overtimeMinutes}</Text>
      </View>
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>{t('attendance.outsideCount')}</Text>
        </View>
        <Text style={styles.singleVal}>{stats.outsideCount}</Text>
      </View>
    </ScrollView>
  );

  return (
    <View style={styles.page}>
      <View style={[styles.safeTop, { height: safeTop }]} />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBack} hitSlop={12}>
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t('attendance.headerStats')}</Text>
        <View style={styles.headerRight} />
      </View>
      <View style={styles.toolbar}>
        <Text style={styles.yearText}>
          {periodType === 'day' ? t('attendance.yearMonth', { y: cursor.getFullYear(), m: cursor.getMonth() + 1 }) : t('attendance.year', { y: cursor.getFullYear() })}
        </Text>
        <View style={styles.segmented}>
          {(['day', 'week', 'month'] as const).map((p) => (
            <Pressable
              key={p}
              style={[styles.segItem, periodType === p && styles.segItemActive]}
              onPress={() => setPeriodType(p)}
            >
              <Text style={[styles.segText, periodType === p && styles.segTextActive]}>
                {p === 'day' ? t('attendance.day') : p === 'week' ? t('attendance.week') : t('attendance.month')}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {periodType === 'day' ? renderDaySelector() : renderWeekMonthNav()}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryBtn} onPress={load}>
            <Text style={styles.retryText}>{t('attendance.retry')}</Text>
          </Pressable>
        </View>
      ) : periodType === 'day' ? (
        renderDayContent()
      ) : (
        renderWeekMonthContent()
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },
  safeTop: { backgroundColor: Theme.bgWhite },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  headerBack: { width: 36, justifyContent: 'center' },
  headerBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
  headerRight: { width: 36 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(16),
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  yearText: { fontSize: rpx(28), color: Theme.textPrimary },
  segmented: { flexDirection: 'row', backgroundColor: '#f0f0f0', borderRadius: rpx(8), padding: 2 },
  segItem: { paddingVertical: rpx(10), paddingHorizontal: rpx(24), borderRadius: rpx(6) },
  segItemActive: { backgroundColor: Theme.bgWhite, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 },
  segText: { fontSize: rpx(26), color: Theme.textSecondary },
  segTextActive: { fontSize: rpx(26), fontWeight: '600', color: Theme.textPrimary },
  weekdayRow: {
    flexDirection: 'row',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(8),
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  weekdayCell: { flex: 1, textAlign: 'center', fontSize: rpx(24), color: Theme.textSecondary },
  monthGridWrap: {
    paddingHorizontal: rpx(16),
    paddingVertical: rpx(12),
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  monthGridRow: { flexDirection: 'row', marginBottom: rpx(8) },
  monthDayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: rpx(10),
    borderRadius: rpx(8),
  },
  monthDayNum: { fontSize: rpx(26), color: Theme.textPrimary },
  dayCellSelected: { backgroundColor: '#1E6FFF' },
  dayCellNumSelected: { color: '#fff', fontWeight: '600' },
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(16),
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  navBtn: { padding: rpx(8) },
  navArrow: { fontSize: 24, color: Theme.textPrimary },
  dateLabel: { fontSize: rpx(28), color: Theme.textPrimary, fontWeight: '500' },
  scroll: { flex: 1 },
  scrollContent: { padding: rpx(24), paddingBottom: rpx(80) },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: rpx(28), color: '#c00', marginBottom: rpx(24) },
  retryBtn: { paddingHorizontal: rpx(32), paddingVertical: rpx(16), backgroundColor: Theme.primary, borderRadius: rpx(8) },
  retryText: { color: '#fff', fontSize: rpx(28) },
  card: {
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(12),
    padding: rpx(24),
    marginBottom: rpx(24),
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: rpx(16) },
  cardTitle: { fontSize: rpx(30), fontWeight: '600', color: Theme.textPrimary },
  ruleHint: { fontSize: rpx(24), color: Theme.textSecondary, marginBottom: rpx(20) },
  timeline: { flexDirection: 'row', paddingLeft: rpx(8) },
  timelineLeftCol: { width: rpx(32), alignItems: 'center' },
  timelineDot: { width: rpx(16), height: rpx(16), borderRadius: rpx(8), backgroundColor: '#1E6FFF' },
  timelineLine: { width: 2, flex: 1, minHeight: rpx(32), backgroundColor: '#e5e5e5' },
  timelineRightCol: { flex: 1, paddingLeft: rpx(16) },
  timelineBlock: { marginBottom: rpx(20) },
  timelineTime: { fontSize: rpx(28), color: Theme.textPrimary, marginBottom: rpx(4) },
  timelineStatus: { fontSize: rpx(24), color: Theme.textSecondary },
  timelineStatusRed: { color: '#ee0a24' },
  ringWrap: { flexDirection: 'row', justifyContent: 'center', gap: rpx(32), marginTop: rpx(24), marginBottom: rpx(28) },
  ringLegend: { flexDirection: 'row', alignItems: 'center', gap: rpx(8) },
  ringDot: { width: rpx(12), height: rpx(12), borderRadius: rpx(6) },
  ringLabel: { fontSize: rpx(24), color: Theme.textSecondary },
  rowLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: rpx(8) },
  rowItem: { fontSize: rpx(24), color: Theme.textSecondary, flex: 1, textAlign: 'center' },
  rowValues: { flexDirection: 'row', justifyContent: 'space-between' },
  rowVal: { fontSize: rpx(26), color: Theme.textPrimary, flex: 1, textAlign: 'center' },
  singleVal: { fontSize: rpx(32), color: Theme.textPrimary, fontWeight: '500' },
});
