/**
 * 会议室预订卡片：房间名、标签、容量、时间轴
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MeetingRoomListStyles } from './MeetingRoomListStyles';
import { MeetingRoomTimeGrid } from './MeetingRoomTimeGrid';
import type { MeetingRoomVO } from '@/src/services/meeting/room';
import type { BookingSegment } from '@/src/hooks/meeting/useMeetingBookingDetail';

type Props = {
  room: MeetingRoomVO;
  segments: BookingSegment[];
  isPastDate: boolean;
  onBookPress: (roomId: number) => void;
  onSegmentPress: (segment: BookingSegment) => void;
};

export function MeetingRoomBookingCard({
  room,
  segments,
  isPastDate,
  onBookPress,
  onSegmentPress,
}: Props) {
  const { t } = useTranslation();

  return (
    <View style={MeetingRoomListStyles.roomCard}>
      <View style={MeetingRoomListStyles.roomRow}>
        <View style={MeetingRoomListStyles.roomNameWrapper}>
          <Text style={MeetingRoomListStyles.roomName}>{room.name}</Text>
          {room.needApproval && (
            <View style={MeetingRoomListStyles.approvalTag}>
              <Text style={MeetingRoomListStyles.approvalTagText}>{t('meeting.approvalTag')}</Text>
            </View>
          )}
          <View
            style={
              room.status === 0
                ? MeetingRoomListStyles.statusTagEnabled
                : MeetingRoomListStyles.statusTagDisabled
            }
          >
            <Text
              style={
                room.status === 0
                  ? MeetingRoomListStyles.statusTagTextEnabled
                  : MeetingRoomListStyles.statusTagTextDisabled
              }
            >
              {room.status === 0 ? t('meeting.statusOn') : t('meeting.statusOff')}
            </Text>
          </View>
        </View>
        {!isPastDate && (
          <Pressable onPress={() => onBookPress(room.id)} style={MeetingRoomListStyles.bookBtn}>
            <Text style={MeetingRoomListStyles.bookBtnText}>{t('meeting.bookNow')}</Text>
          </Pressable>
        )}
      </View>
      {room.capacity != null && (
        <Text style={MeetingRoomListStyles.capacity}>{t('meeting.capacity', { n: room.capacity })}</Text>
      )}
      <MeetingRoomTimeGrid segments={segments} onSegmentPress={onSegmentPress} />
    </View>
  );
}
