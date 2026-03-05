/**
 * 纯 JS 时间选择器（滚轮式）：鸿蒙可用，24 小时制
 */
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, NativeSyntheticEvent, NativeScrollEvent } from 'react-native';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

const ITEM_HEIGHT = 44;
const VISIBLE_ITEMS = 5;

export interface TimePickerWheelProps {
  value: { hours: number; minutes: number };
  onConfirm: (value: { hours: number; minutes: number }) => void;
  onDismiss: () => void;
  label?: string;
  saveLabel?: string;
}

export default function TimePickerWheel({
  value,
  onConfirm,
  onDismiss,
  label = '选择时间',
  saveLabel = '确定',
}: TimePickerWheelProps) {
  const [hours, setHours] = useState(value.hours);
  const [minutes, setMinutes] = useState(value.minutes);
  const hourScrollRef = useRef<ScrollView>(null);
  const minScrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    setTimeout(() => {
      hourScrollRef.current?.scrollTo({ y: value.hours * ITEM_HEIGHT, animated: false });
      minScrollRef.current?.scrollTo({ y: value.minutes * ITEM_HEIGHT, animated: false });
    }, 100);
  }, [value.hours, value.minutes]);

  const handleHourScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.round(y / ITEM_HEIGHT);
    const h = Math.max(0, Math.min(23, idx));
    setHours(h);
  };

  const handleMinuteScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.round(y / ITEM_HEIGHT);
    const m = Math.max(0, Math.min(59, idx));
    setMinutes(m);
  };

  const handleConfirm = () => {
    onConfirm({ hours, minutes });
    onDismiss();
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
      <View style={styles.wheelRow}>
        <View style={styles.wheelWrap}>
          <ScrollView
            ref={hourScrollRef}
            style={styles.scroll}
            showsVerticalScrollIndicator={false}
            snapToInterval={ITEM_HEIGHT}
            snapToAlignment="center"
            decelerationRate="fast"
            onMomentumScrollEnd={handleHourScroll}
            contentContainerStyle={styles.scrollContent}
          >
            {HOURS.map((h) => (
              <View key={h} style={styles.item}>
                <Text style={styles.itemText}>{String(h).padStart(2, '0')}</Text>
              </View>
            ))}
          </ScrollView>
          <View style={styles.selector} pointerEvents="none" />
        </View>
        <Text style={styles.separator}>:</Text>
        <View style={styles.wheelWrap}>
          <ScrollView
            ref={minScrollRef}
            style={styles.scroll}
            showsVerticalScrollIndicator={false}
            snapToInterval={ITEM_HEIGHT}
            snapToAlignment="center"
            decelerationRate="fast"
            onMomentumScrollEnd={handleMinuteScroll}
            contentContainerStyle={styles.scrollContent}
          >
            {MINUTES.map((m) => (
              <View key={m} style={styles.item}>
                <Text style={styles.itemText}>{String(m).padStart(2, '0')}</Text>
              </View>
            ))}
          </ScrollView>
          <View style={styles.selector} pointerEvents="none" />
        </View>
      </View>
      <Text style={styles.hint}>当前选择: {String(hours).padStart(2, '0')}:{String(minutes).padStart(2, '0')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 20,
    overflow: 'hidden',
    paddingBottom: 24,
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
  wheelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  wheelWrap: {
    height: ITEM_HEIGHT * VISIBLE_ITEMS,
    width: 72,
    position: 'relative',
  },
  scroll: {
    height: ITEM_HEIGHT * VISIBLE_ITEMS,
  },
  scrollContent: {
    paddingVertical: ITEM_HEIGHT * 2,
  },
  item: {
    height: ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemText: { fontSize: 22, color: '#1a1a1a', fontWeight: '500' },
  selector: {
    position: 'absolute',
    top: ITEM_HEIGHT * 2,
    left: 0,
    right: 0,
    height: ITEM_HEIGHT,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
    backgroundColor: 'rgba(30, 111, 255, 0.06)',
  },
  separator: {
    fontSize: 24,
    fontWeight: '600',
    color: '#1a1a1a',
    marginHorizontal: 4,
  },
  hint: {
    fontSize: 13,
    color: '#999',
    textAlign: 'center',
    marginTop: 12,
  },
});
