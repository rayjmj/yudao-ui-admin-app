import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { WEEKDAY_LABELS } from '@/src/features/attendance/statsConstants';
import { statsStyles } from '@/src/features/attendance/statsStyles';

type Props = {
  monthGrid: (number | null)[][];
  cursor: Date;
  onSelectDay: (dayNum: number) => void;
};

export function StatsDaySelector({ monthGrid, cursor, onSelectDay }: Props) {
  return (
    <>
      <View style={statsStyles.weekdayRow}>
        {WEEKDAY_LABELS.map((w) => (
          <Text key={w} style={statsStyles.weekdayCell}>{w}</Text>
        ))}
      </View>
      <View style={statsStyles.monthGridWrap}>
        {monthGrid.map((row, rowIdx) => (
          <View key={rowIdx} style={statsStyles.monthGridRow}>
            {row.map((dayNum, colIdx) => {
              if (dayNum === null) {
                return <View key={colIdx} style={statsStyles.monthDayCell} />;
              }
              const selected = cursor.getDate() === dayNum;
              return (
                <Pressable
                  key={colIdx}
                  style={[statsStyles.monthDayCell, selected && statsStyles.dayCellSelected]}
                  onPress={() => onSelectDay(dayNum)}
                >
                  <Text style={[statsStyles.monthDayNum, selected && statsStyles.dayCellNumSelected]}>{dayNum}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </>
  );
}
