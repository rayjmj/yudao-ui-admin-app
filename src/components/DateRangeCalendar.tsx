/**
 * 纯 JS 日历范围选择器：与 iOS react-native-paper-dates 风格一致，鸿蒙可用。
 * 无原生依赖，仅用 View/Text/ScrollView/Pressable 实现。
 */
import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];

function getDaysInMonth(year: number, month: number): (number | null)[] {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const firstDay = first.getDay();
  const totalDays = last.getDate();
  const pad: null[] = Array(firstDay).fill(null);
  const days = Array.from({ length: totalDays }, (_, i) => i + 1);
  const cells = [...pad, ...days];
  while (cells.length < 42) cells.push(null);
  return cells.slice(0, 42);
}

function toKey(year: number, month: number, day: number) {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export interface DateRangeCalendarProps {
  startDate?: Date;
  endDate?: Date;
  onSelect: (start: Date, end: Date) => void;
  onDismiss: () => void;
  label?: string;
  startLabel?: string;
  endLabel?: string;
  saveLabel?: string;
}

export default function DateRangeCalendar({
  startDate,
  endDate,
  onSelect,
  onDismiss,
  label = '到达日期',
  startLabel = '开始',
  endLabel = '结束',
  saveLabel = '确定',
}: DateRangeCalendarProps) {
  const today = new Date();
  const [selecting, setSelecting] = useState<'start' | 'end'>('start');
  const [start, setStart] = useState<Date | undefined>(startDate);
  const [end, setEnd] = useState<Date | undefined>(endDate);

  useEffect(() => {
    setStart(startDate);
    setEnd(endDate);
  }, [startDate, endDate]);

  const rangeText = useMemo(() => {
    if (start && end) {
      const a = toKey(start.getFullYear(), start.getMonth(), start.getDate());
      const b = toKey(end.getFullYear(), end.getMonth(), end.getDate());
      const [s, e] = a <= b ? [a, b] : [b, a];
      return `${s} - ${e}`;
    }
    if (start) return toKey(start.getFullYear(), start.getMonth(), start.getDate());
    if (end) return toKey(end.getFullYear(), end.getMonth(), end.getDate());
    return `${startLabel} - ${endLabel}`;
  }, [start, end, startLabel, endLabel]);

  const handleDayPress = (year: number, month: number, day: number) => {
    const d = new Date(year, month, day);
    if (selecting === 'start') {
      setStart(d);
      if (end && d > end) setEnd(undefined);
      setSelecting('end');
    } else {
      setEnd(d);
      if (start && d < start) {
        setStart(d);
        setEnd(start);
      }
      setSelecting('start');
    }
  };

  const handleConfirm = () => {
    const s = start ?? today;
    const e = end ?? start ?? today;
    const [a, b] = s <= e ? [s, e] : [e, s];
    onSelect(a, b);
    onDismiss();
  };

  const months = useMemo(() => {
    const list: { year: number; month: number }[] = [];
    const now = new Date();
    for (let i = -1; i <= 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      list.push({ year: d.getFullYear(), month: d.getMonth() });
    }
    return list;
  }, []);

  const isInRange = (y: number, m: number, day: number) => {
    if (!start || !end) return false;
    const d = new Date(y, m, day).getTime();
    const [s, e] = start <= end ? [start, end] : [end, start];
    return d >= s.getTime() && d <= e.getTime();
  };

  const isToday = (y: number, m: number, day: number) => {
    return y === today.getFullYear() && m === today.getMonth() && day === today.getDate();
  };

  const isStartOrEnd = (y: number, m: number, day: number) => {
    const d = new Date(y, m, day);
    return (start && d.toDateString() === start.toDateString()) ||
           (end && d.toDateString() === end.toDateString());
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable style={styles.closeBtn} onPress={onDismiss} hitSlop={12}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
        <Text style={styles.title}>{label}</Text>
        <Pressable style={styles.saveBtn} onPress={handleConfirm} hitSlop={12}>
          <Text style={styles.saveText}>{saveLabel}</Text>
        </Pressable>
      </View>
      <View style={styles.rangeCard}>
        <Text style={styles.rangeLabel}>已选日期</Text>
        <Text style={styles.rangeText} numberOfLines={1}>{rangeText}</Text>
      </View>
      <View style={styles.weekdayRow}>
        {WEEKDAYS.map((w, i) => (
          <Text key={w} style={[styles.weekday, i === 0 || i === 6 ? styles.weekend : null]}>{w}</Text>
        ))}
      </View>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {months.map(({ year, month }) => {
          const days = getDaysInMonth(year, month);
          return (
            <View key={`${year}-${month}`} style={styles.monthBlock}>
              <Text style={styles.monthTitle}>{MONTHS[month]} {year}</Text>
              <View style={styles.grid}>
                {days.map((day, i) => {
                  if (day === null) return <View key={i} style={styles.cell} />;
                  const inRange = isInRange(year, month, day);
                  const selected = isStartOrEnd(year, month, day);
                  const todayCell = isToday(year, month, day);
                  return (
                    <Pressable
                      key={i}
                      style={({ pressed }) => [
                        styles.cell,
                        inRange && !selected && styles.cellInRange,
                        selected && styles.cellSelected,
                        todayCell && !selected && styles.cellToday,
                        pressed && styles.cellPressed,
                      ]}
                      onPress={() => handleDayPress(year, month, day)}
                    >
                      <Text style={[
                        styles.cellText,
                        selected && styles.cellTextSelected,
                        todayCell && !selected && styles.cellTextToday,
                      ]}>
                        {day}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const CELL_SIZE = 44;
const COLS = 7;
const PRIMARY = '#1E6FFF';
const PRIMARY_LIGHT = 'rgba(30, 111, 255, 0.12)';
const TEXT = '#1a1a1a';
const TEXT_SECONDARY = '#666';
const TEXT_TERTIARY = '#999';
const BORDER = '#eee';
const BG_CARD = '#f8f9fb';

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 20,
    overflow: 'hidden',
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    backgroundColor: '#fff',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: { fontSize: 22, color: TEXT_SECONDARY, fontWeight: '300', lineHeight: 24 },
  title: { fontSize: 18, fontWeight: '600', color: TEXT },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: PRIMARY_LIGHT,
  },
  saveText: { fontSize: 16, color: PRIMARY, fontWeight: '600' },
  rangeCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: BG_CARD,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
  },
  rangeLabel: {
    fontSize: 12,
    color: TEXT_TERTIARY,
    marginBottom: 4,
  },
  rangeText: {
    fontSize: 17,
    fontWeight: '600',
    color: TEXT,
    letterSpacing: 0.3,
  },
  weekdayRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingBottom: 12,
    marginBottom: 4,
  },
  weekday: {
    width: CELL_SIZE,
    textAlign: 'center',
    fontSize: 13,
    color: TEXT_TERTIARY,
    fontWeight: '500',
  },
  weekend: { color: '#bbb' },
  scroll: { maxHeight: 380, paddingHorizontal: 4 },
  monthBlock: { paddingHorizontal: 12, paddingBottom: 28 },
  monthTitle: {
    fontSize: 15,
    color: TEXT_SECONDARY,
    fontWeight: '600',
    marginBottom: 12,
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: COLS * CELL_SIZE,
  },
  cell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: CELL_SIZE / 2,
  },
  cellInRange: {
    backgroundColor: PRIMARY_LIGHT,
  },
  cellSelected: {
    backgroundColor: PRIMARY,
  },
  cellToday: {
    borderWidth: 1.5,
    borderColor: PRIMARY,
  },
  cellPressed: {
    opacity: 0.7,
  },
  cellText: { fontSize: 15, color: TEXT, fontWeight: '500' },
  cellTextSelected: { color: '#fff', fontWeight: '600' },
  cellTextToday: { color: PRIMARY, fontWeight: '600' },
});
