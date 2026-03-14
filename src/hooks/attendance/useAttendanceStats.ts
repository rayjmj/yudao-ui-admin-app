/**
 * 考勤统计页数据与导航逻辑
 */
import React, { useCallback, useMemo, useState } from 'react';
import {
  getMyAttendanceStat,
  type MyStatSummary,
  type AttendanceDailyItem,
} from '@/src/services/attendance/daily';
import { getAttendanceToday } from '@/src/services/attendance/record';
import type { PeriodType } from '@/src/features/attendance/statsConstants';
import {
  formatMonth,
  formatDateKey,
  getWeekRange,
  getMonthCalendarGrid,
  getDatesInRange,
  calcWorkHoursFromTimes,
  aggregateFromDailyList,
  type StatsAggregate,
} from '@/src/features/attendance/statsUtils';

export function useAttendanceStats(t: (k: string) => string) {
  const [periodType, setPeriodType] = useState<PeriodType>('day');
  const [cursor, setCursor] = useState(() => new Date());
  const [data, setData] = useState<MyStatSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [todayFallback, setTodayFallback] = useState<AttendanceDailyItem | null>(null);

  const todayKey = useMemo(() => formatDateKey(new Date()), []);
  const isViewingToday = periodType === 'day' && formatDateKey(cursor) === todayKey;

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

  const effectiveDayRecord = dayRecord ?? (isViewingToday ? todayFallback : null);

  const stats = useMemo((): StatsAggregate => {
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

  return {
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
  };
}
