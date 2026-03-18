/**
 * 会议室 — 合并预订与预约记录（与截图一致：日期条、图例、房间时间轴、立即预订）
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getUserId } from '@/src/store/auth';
import { OnlineMeetingContent } from './online-list';
import {
  MeetingRoomDateBar,
  MeetingRoomBookingCard,
  MeetingBookingDetailModal,
} from '@/src/components/meeting';
import { MeetingRoomListStyles } from '@/src/components/meeting/MeetingRoomListStyles';
import {
  useMeetingRoomList,
  useMeetingDatePicker,
  useMeetingBookingDetail,
} from '@/src/hooks/meeting';
import {
  MEETING_TEAL,
  TAB_ACTIVE_COLOR,
  AVAILABLE_GRAY,
  BOOKED_GRAY,
  PENDING_ORANGE,
} from '@/src/features/meeting/roomListConstants';
import { buildSegments, getTodayStr } from '@/src/features/meeting/roomListUtils';

export default function MeetingRoomListScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const currentUserId = getUserId();
  const todayStr = getTodayStr();

  const [activeTab, setActiveTab] = useState<'room' | 'online'>('room');

  const datePicker = useMeetingDatePicker();
  const { selectedDate, setSelectedDate } = datePicker;

  const { rooms, bookingsByRoom, loading, refreshing, refresh } = useMeetingRoomList(selectedDate);
  const { selectedBooking, showDetailModal, openDetail, closeDetail } = useMeetingBookingDetail();

  const isPastDate = selectedDate < todayStr;

  const getSegments = (roomId: number) =>
    buildSegments(bookingsByRoom[roomId] ?? [], currentUserId, t);

  return (
    <View style={MeetingRoomListStyles.page}>
      <View style={[MeetingRoomListStyles.header, { paddingTop: insets.top }]}>
        <View style={MeetingRoomListStyles.headerInner}>
          <TouchableOpacity
            onPress={() => router.back()}
            activeOpacity={0.5}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={MeetingRoomListStyles.backBtn}
          >
            <Text style={MeetingRoomListStyles.backArrow}>{'‹'}</Text>
          </TouchableOpacity>
          <View style={MeetingRoomListStyles.headerTitle} pointerEvents="none">
            <Text style={MeetingRoomListStyles.headerTitleText}>{t('meeting.title')}</Text>
          </View>
          <TouchableOpacity
            onPress={() =>
              activeTab === 'room'
                ? router.push('/meeting/my')
                : router.push('/meeting/online-create' as any)
            }
            activeOpacity={0.5}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={MeetingRoomListStyles.rightBtn}
          >
            <Text style={[activeTab === 'room' ? MeetingRoomListStyles.rightText : MeetingRoomListStyles.rightTextPlus, { color: TAB_ACTIVE_COLOR }]} numberOfLines={1}>
              {activeTab === 'room' ? t('meeting.myBookings') : '+'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={MeetingRoomListStyles.tabBar}>
          <Pressable style={MeetingRoomListStyles.tab} onPress={() => setActiveTab('room')}>
            <Text style={[MeetingRoomListStyles.tabText, activeTab === 'room' && MeetingRoomListStyles.tabTextActive]}>
              {t('meeting.roomTab')}
            </Text>
            {activeTab === 'room' && <View style={MeetingRoomListStyles.tabIndicator} />}
          </Pressable>
          <Pressable style={MeetingRoomListStyles.tab} onPress={() => setActiveTab('online')}>
            <Text style={[MeetingRoomListStyles.tabText, activeTab === 'online' && MeetingRoomListStyles.tabTextActive]}>
              {t('im.onlineMeetingTab')}
            </Text>
            {activeTab === 'online' && <View style={MeetingRoomListStyles.tabIndicator} />}
          </Pressable>
        </View>
      </View>

      {activeTab === 'online' && <OnlineMeetingContent />}

      {activeTab === 'room' && (
        <>
          <MeetingRoomDateBar {...datePicker} />

          <View style={MeetingRoomListStyles.legend}>
            <View style={MeetingRoomListStyles.legendItem}>
              <View style={[MeetingRoomListStyles.legendDot, { backgroundColor: AVAILABLE_GRAY }]} />
              <Text style={MeetingRoomListStyles.legendText}>{t('meeting.available')}</Text>
            </View>
            <View style={MeetingRoomListStyles.legendItem}>
              <View style={[MeetingRoomListStyles.legendDot, { backgroundColor: BOOKED_GRAY }]} />
              <Text style={MeetingRoomListStyles.legendText}>{t('meeting.booked')}</Text>
            </View>
            <View style={MeetingRoomListStyles.legendItem}>
              <View style={[MeetingRoomListStyles.legendDot, { backgroundColor: PENDING_ORANGE }]} />
              <Text style={MeetingRoomListStyles.legendText}>{t('meeting.pending')}</Text>
            </View>
            <View style={MeetingRoomListStyles.legendItem}>
              <View style={[MeetingRoomListStyles.legendDot, { backgroundColor: MEETING_TEAL }]} />
              <Text style={MeetingRoomListStyles.legendText}>{t('meeting.myBookingsLegend')}</Text>
            </View>
          </View>

          {loading ? (
            <View style={MeetingRoomListStyles.center}>
              <ActivityIndicator size="large" color={MEETING_TEAL} />
            </View>
          ) : (
            <ScrollView
              style={MeetingRoomListStyles.body}
              contentContainerStyle={MeetingRoomListStyles.bodyContent}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
            >
              {rooms.map((room) => (
                <MeetingRoomBookingCard
                  key={room.id}
                  room={room}
                  segments={getSegments(room.id)}
                  isPastDate={isPastDate}
                  onBookPress={(roomId) => router.push(`/meeting/book/${roomId}` as any)}
                  onSegmentPress={openDetail}
                />
              ))}
              {rooms.length === 0 && (
                <View style={MeetingRoomListStyles.empty}>
                  <Text style={MeetingRoomListStyles.emptyText}>{t('meeting.noRooms')}</Text>
                </View>
              )}
            </ScrollView>
          )}

          <MeetingBookingDetailModal
            visible={showDetailModal}
            selectedBooking={selectedBooking}
            onClose={closeDetail}
          />
        </>
      )}
    </View>
  );
}
