/**
 * 会议室预约详情弹窗
 */
import React from 'react';
import { View, Text, Modal, TouchableOpacity, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useMeetingContextOptional } from '@/src/contexts/MeetingContext';
import { confirmReplaceAndStartMeeting } from '@/src/utils/meetingConflict';
import { MeetingRoomListStyles } from './MeetingRoomListStyles';
import { getSegmentColor } from '@/src/features/meeting/roomListUtils';
import { getMeetingToken } from '@/src/services/meeting/online';
import type { BookingSegment } from '@/src/hooks/meeting/useMeetingBookingDetail';

type Props = {
  visible: boolean;
  selectedBooking: BookingSegment | null;
  onClose: () => void;
};

export function MeetingBookingDetailModal({ visible, selectedBooking, onClose }: Props) {
  const { t } = useTranslation();
  const meetingCtx = useMeetingContextOptional();

  const handleJoinOnline = async () => {
    const mid = selectedBooking?.bookingData?.meetingId;
    if (!mid) return;
    onClose();
    try {
      const resp = await getMeetingToken(mid);
      const params = {
        type: 'meeting' as const,
        meetingId: String(mid),
        roomName: resp.roomName,
        token: resp.token,
        serverUrl: resp.serverUrl,
        mode: 'video' as const,
        title: selectedBooking?.title || '',
      };
      await confirmReplaceAndStartMeeting(meetingCtx, params, t);
    } catch (e) {
      Alert.alert(
        t('common.tip'),
        e instanceof Error ? e.message : t('im.meetingStartFailed')
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={MeetingRoomListStyles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={MeetingRoomListStyles.modalContent} onStartShouldSetResponder={() => true}>
          <View style={MeetingRoomListStyles.modalHeader}>
            <Text style={MeetingRoomListStyles.modalTitle}>{t('meeting.detailTitle')}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={MeetingRoomListStyles.modalCloseBtn}>✕</Text>
            </TouchableOpacity>
          </View>
          {selectedBooking && (
            <View style={MeetingRoomListStyles.modalBody}>
              <View style={MeetingRoomListStyles.detailRow}>
                <Text style={MeetingRoomListStyles.detailLabel}>{t('meeting.subjectDetail')}</Text>
                <Text style={MeetingRoomListStyles.detailValue}>
                  {selectedBooking.title || t('meeting.noTitle')}
                </Text>
              </View>
              <View style={MeetingRoomListStyles.detailRow}>
                <Text style={MeetingRoomListStyles.detailLabel}>{t('meeting.timeDetail')}</Text>
                <Text style={MeetingRoomListStyles.detailValue}>{selectedBooking.timeText}</Text>
              </View>
              <View style={MeetingRoomListStyles.detailRow}>
                <Text style={MeetingRoomListStyles.detailLabel}>{t('meeting.statusDetail')}</Text>
                <View
                  style={[
                    MeetingRoomListStyles.statusBadge,
                    { backgroundColor: getSegmentColor(selectedBooking.type) },
                  ]}
                >
                  <Text style={MeetingRoomListStyles.statusText}>{selectedBooking.typeLabel}</Text>
                </View>
              </View>
              {selectedBooking.bookerName && (
                <View style={MeetingRoomListStyles.detailRow}>
                  <Text style={MeetingRoomListStyles.detailLabel}>{t('meeting.bookerDetail')}</Text>
                  <Text style={MeetingRoomListStyles.detailValue}>{selectedBooking.bookerName}</Text>
                </View>
              )}
              {selectedBooking.bookingData?.remark && (
                <View style={MeetingRoomListStyles.detailRow}>
                  <Text style={MeetingRoomListStyles.detailLabel}>{t('meeting.remarkDetail')}</Text>
                  <Text style={MeetingRoomListStyles.detailValue}>
                    {selectedBooking.bookingData.remark}
                  </Text>
                </View>
              )}
              {selectedBooking.bookingData?.meetingId && (
                <TouchableOpacity
                  style={MeetingRoomListStyles.joinOnlineBtn}
                  onPress={handleJoinOnline}
                  activeOpacity={0.7}
                >
                  <Text style={MeetingRoomListStyles.joinOnlineBtnText}>
                    {t('meeting.joinOnlineMeeting')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          <TouchableOpacity style={MeetingRoomListStyles.modalCloseButton} onPress={onClose}>
            <Text style={MeetingRoomListStyles.modalCloseButtonText}>{t('meeting.close')}</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}
