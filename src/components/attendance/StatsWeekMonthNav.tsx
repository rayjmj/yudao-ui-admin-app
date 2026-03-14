import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { statsStyles } from '@/src/features/attendance/statsStyles';

type Props = {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  showNextArrow: boolean;
};

export function StatsWeekMonthNav({ label, onPrev, onNext, showNextArrow }: Props) {
  return (
    <View style={statsStyles.dateNav}>
      <Pressable onPress={onPrev} style={statsStyles.navBtn} hitSlop={12}>
        <Text style={statsStyles.navArrow}>{'‹'}</Text>
      </Pressable>
      <Text style={statsStyles.dateLabel}>{label}</Text>
      {showNextArrow ? (
        <Pressable onPress={onNext} style={statsStyles.navBtn} hitSlop={12}>
          <Text style={statsStyles.navArrow}>{'›'}</Text>
        </Pressable>
      ) : (
        <View style={statsStyles.navBtn} />
      )}
    </View>
  );
}
