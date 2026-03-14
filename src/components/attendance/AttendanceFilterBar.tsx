import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { attendanceStyles } from '@/src/features/attendance/attendanceStyles';
import type { TopTab } from '@/src/features/attendance/attendanceConstants';

type Props = {
  topTab: TopTab;
  setTopTab: (t: TopTab) => void;
  tabWorkLabel: string;
  tabOutsideLabel: string;
};

export function AttendanceFilterBar({
  topTab,
  setTopTab,
  tabWorkLabel,
  tabOutsideLabel,
}: Props) {
  return (
    <View style={attendanceStyles.tabBar}>
      <View style={attendanceStyles.tabTrack}>
        {(['work', 'outside'] as const).map((tab) => {
          const active = topTab === tab;
          const label = tab === 'work' ? tabWorkLabel : tabOutsideLabel;
          return (
            <Pressable
              key={tab}
              style={[attendanceStyles.tabItem, active && attendanceStyles.tabItemActive]}
              onPress={() => setTopTab(tab)}
            >
              <Text
                style={[attendanceStyles.tabText, active && attendanceStyles.tabTextActive]}
              >
                {label}
              </Text>
              {active && <View style={attendanceStyles.tabIndicator} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
