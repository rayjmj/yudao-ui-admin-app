/**
 * 会议室列表数据与刷新
 */
import { useState, useCallback, useEffect } from 'react';
import { getErrorMessage } from '@/src/utils/logger';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getMeetingRoomPage, type MeetingRoomVO } from '@/src/services/meeting/room';
import { listByRoom, type MeetingBookingByRoomVO } from '@/src/services/meeting/booking';
import { getTodayStr } from '@/src/features/meeting/roomListUtils';

export function useMeetingRoomList(selectedDate: string) {
  const { t } = useTranslation();
  const [rooms, setRooms] = useState<MeetingRoomVO[]>([]);
  const [bookingsByRoom, setBookingsByRoom] = useState<Record<number, MeetingBookingByRoomVO[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getMeetingRoomPage({ pageNo: 1, pageSize: 100 });
      const roomsList = res?.list ?? [];
      const activeRooms = roomsList.filter((r) => r.status === 0);
      setRooms(activeRooms);

      const map: Record<number, MeetingBookingByRoomVO[]> = {};
      await Promise.all(
        activeRooms.map(async (room) => {
          try {
            const bookings = await listByRoom({ roomId: room.id, date: selectedDate });
            let bookingList: MeetingBookingByRoomVO[] = [];
            if (Array.isArray(bookings)) {
              bookingList = bookings;
            } else if (Array.isArray((bookings as any)?.data)) {
              bookingList = (bookings as any).data;
            } else if (Array.isArray((bookings as any)?.list)) {
              bookingList = (bookings as any).list;
            }
            map[room.id] = bookingList;
          } catch {
            map[room.id] = [];
          }
        })
      );
      setBookingsByRoom(map);
    } catch (e: unknown) {
      Alert.alert(t('meeting.loadFailed'), getErrorMessage(e) || t('meeting.roomListFailed'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate, t]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  return { rooms, bookingsByRoom, loading, refreshing, refresh };
}
