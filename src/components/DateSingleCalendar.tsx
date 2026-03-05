/**
 * 纯 JS 单日期选择器：鸿蒙可用，与 DateRangeCalendar 风格一致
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

export interface DateSingleCalendarProps {
  value?: Date;
  minimumDate?: Date;
  onSelect: (date: Date) => void;
  onDismiss: () => void;
  label?: string;
  saveLabel?: string;
}

export default function DateSingleCalendar({
  value,
  minimumDate,
  onSelect,
  onDismiss,
  label = '选择日期',
  saveLabel = '确定',
}: DateSingleCalendarProps) {
  const today = new Date();
  const [selected, setSelected] = useState<Date | undefined>(value);
  const minTime = minimumDate?.getTime() ?? 0;

  useEffect(() => {
    setSelected(value);
  }, [value]);

  const months = useMemo(() => {
    const list: { year: number; month: number }[] = [];
    const now = new Date();
    for (let i = -1; i <= 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      list.push({ year: d.getFullYear(), month: d.getMonth() });
    }
    return list;
  }, []);

  const isSelected = (y: number, m: number, day: number) => {
    if (!selected) return false;
    return y === selected.getFullYear() && m === selected.getMonth() && day === selected.getDate();
  };

  const isToday = (y: number, m: number, day: number) =>
    y === today.getFullYear() && m === today.getMonth() && day === today.getDate();

  const isDisabled = (y: number, m: number, day: number) => {
    const d = new Date(y, m, day);
    return d.getTime() < minTime;
  };

  const handleDayPress = (year: number, month: number, day: number) => {
    const d = new Date(year, month, day);
    if (d.getTime() < minTime) return;
    setSelected(d);
  };

  const handleConfirm = () => {
    if (selected) onSelect(selected);
    onDismiss();
  };

  const PRIMARY = '#1E6FFF';
  const PRIMARY_LIGHT = 'rgba(30, 111, 255, 0.12)';
  const TEXT = '#1a1a1a';
  const TEXT_SECONDARY = '#666';
  const TEXT_TERTIARY = '#999';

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
                  const sel = isSelected(year, month, day);
                  const todayCell = isToday(year, month, day);
                  const disabled = isDisabled(year, month, day);
                  return (
                    <Pressable
                      key={i}
                      style={({ pressed }) => [
                        styles.cell,
                        sel && styles.cellSelected,
                        todayCell && !sel && styles.cellToday,
                        disabled && styles.cellDisabled,
                        pressed && !disabled && styles.cellPressed,
                      ]}
                      onPress={() => handleDayPress(year, month, day)}
                      disabled={disabled}
                    >
                      <Text style={[
                        styles.cellText,
                        sel && styles.cellTextSelected,
                        todayCell && !sel && styles.cellTextToday,
                        disabled && styles.cellTextDisabled,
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
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: { fontSize: 22, color: '#666', fontWeight: '300', lineHeight: 24 },
  title: { fontSize: 18, fontWeight: '600', color: '#1a1a1a' },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(30, 111, 255, 0.12)',
  },
  saveText: { fontSize: 16, color: '#1E6FFF', fontWeight: '600' },
  weekdayRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  weekday: {
    width: CELL_SIZE,
    textAlign: 'center',
    fontSize: 13,
    color: '#999',
    fontWeight: '500',
  },
  weekend: { color: '#bbb' },
  scroll: { maxHeight: 380, paddingHorizontal: 4 },
  monthBlock: { paddingHorizontal: 12, paddingBottom: 28 },
  monthTitle: {
    fontSize: 15,
    color: '#666',
    fontWeight: '600',
    marginBottom: 12,
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 7 * CELL_SIZE,
  },
  cell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: CELL_SIZE / 2,
  },
  cellSelected: { backgroundColor: '#1E6FFF' },
  cellToday: { borderWidth: 1.5, borderColor: '#1E6FFF' },
  cellDisabled: { opacity: 0.35 },
  cellPressed: { opacity: 0.7 },
  cellText: { fontSize: 15, color: '#1a1a1a', fontWeight: '500' },
  cellTextSelected: { color: '#fff', fontWeight: '600' },
  cellTextToday: { color: '#1E6FFF', fontWeight: '600' },
  cellTextDisabled: { color: '#999' },
});
