/**
 * 会议室时间轴：8:00–23:00 时间段展示
 */
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { MeetingRoomListStyles } from './MeetingRoomListStyles';
import { getSegmentColor } from '@/src/features/meeting/roomListUtils';
import type { BookingSegment } from '@/src/hooks/meeting/useMeetingBookingDetail';

type Props = {
  segments: BookingSegment[];
  onSegmentPress: (segment: BookingSegment) => void;
};

export function MeetingRoomTimeGrid({ segments, onSegmentPress }: Props) {
  return (
    <View style={MeetingRoomListStyles.timelineWrap}>
      <View style={MeetingRoomListStyles.timelineBar}>
        {segments.map((seg, idx) => (
          <TouchableOpacity
            key={seg.id || idx}
            activeOpacity={0.7}
            onPress={() => onSegmentPress(seg)}
            style={[
              MeetingRoomListStyles.timelineSeg,
              {
                left: `${seg.left}%`,
                width: `${seg.width}%`,
                backgroundColor: getSegmentColor(seg.type),
              },
            ]}
          />
        ))}
      </View>
      <View style={MeetingRoomListStyles.timelineLabels}>
        <Text style={MeetingRoomListStyles.timelineLabel}>8:00</Text>
        <Text style={MeetingRoomListStyles.timelineLabel}>13:00</Text>
        <Text style={MeetingRoomListStyles.timelineLabel}>18:00</Text>
        <Text style={MeetingRoomListStyles.timelineLabel}>23:00</Text>
      </View>
    </View>
  );
}
