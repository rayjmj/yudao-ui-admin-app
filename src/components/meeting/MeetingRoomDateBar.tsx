/**
 * 会议室日期选择条：左侧月份年份 + 右侧可滑动日期列表
 */
import React from 'react';
import { View, Text, FlatList, Pressable } from 'react-native';
import { MeetingRoomListStyles } from './MeetingRoomListStyles';
import type { useMeetingDatePicker } from '@/src/hooks/meeting/useMeetingDatePicker';

type DateItem = {
  date: Date;
  dateStr: string;
  day: number;
  weekday: string;
  isToday: boolean;
  isPast: boolean;
};

type Props = ReturnType<typeof useMeetingDatePicker>;

export function MeetingRoomDateBar({
  monthYear,
  allDates,
  selectedDate,
  setSelectedDate,
  dateColumnWidth,
  flatListRef,
  selectedIndex,
  onViewableItemsChanged,
  viewabilityConfig,
}: Props) {
  const renderDateItem = ({ item }: { item: DateItem }) => {
    const isSelected = item.dateStr === selectedDate;
    const isPast = item.isPast;
    return (
      <Pressable
        onPress={() => setSelectedDate(item.dateStr)}
        style={[MeetingRoomListStyles.dateColumn, { width: dateColumnWidth }]}
      >
        <Text
          style={[
            MeetingRoomListStyles.weekdayText,
            isSelected && MeetingRoomListStyles.weekdaySelected,
            isPast && !isSelected && MeetingRoomListStyles.weekdayPast,
          ]}
        >
          {item.weekday}
        </Text>
        <View
          style={[
            MeetingRoomListStyles.dayCell,
            isSelected && MeetingRoomListStyles.dayCellSelected,
          ]}
        >
          <Text
            style={[
              MeetingRoomListStyles.dayNum,
              isSelected && MeetingRoomListStyles.dayNumSelected,
              isPast && !isSelected && MeetingRoomListStyles.dayNumPast,
            ]}
          >
            {item.day}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={MeetingRoomListStyles.calendarSection}>
      <View style={MeetingRoomListStyles.monthYearPanel}>
        <Text style={MeetingRoomListStyles.monthTextLarge}>{monthYear.month}</Text>
        <Text style={MeetingRoomListStyles.yearTextLarge}>{monthYear.year}</Text>
      </View>
      <View style={MeetingRoomListStyles.dateScrollArea}>
        <FlatList
          ref={flatListRef}
          data={allDates}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.dateStr}
          renderItem={renderDateItem}
          getItemLayout={(_, index) => ({
            length: dateColumnWidth,
            offset: dateColumnWidth * index,
            index,
          })}
          initialScrollIndex={
            selectedIndex >= 0 ? Math.floor(selectedIndex / 7) * 7 : Math.floor(180 / 7) * 7
          }
          contentContainerStyle={MeetingRoomListStyles.dateScrollContent}
          snapToInterval={dateColumnWidth * 7}
          pagingEnabled={false}
          snapToAlignment="start"
          decelerationRate="fast"
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          onScrollToIndexFailed={(info) => {
            setTimeout(() => {
              flatListRef.current?.scrollToIndex({
                index: info.index,
                animated: false,
              });
            }, 100);
          }}
        />
      </View>
    </View>
  );
}
