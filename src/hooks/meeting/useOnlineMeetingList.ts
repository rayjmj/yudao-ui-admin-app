/**
 * 在线会议列表：数据获取、筛选、刷新、日期选择
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { getMyMeetings, getMeetingsByConversationRid, type MeetingResp } from '@/src/services/meeting/online';
import { isMeetingExpired } from '@/src/features/meeting/onlineDetailUtils';
import { useMeetingDatePicker } from './useMeetingDatePicker';

export function useOnlineMeetingList(conversationRid: string) {
  const { t } = useTranslation();
  const datePicker = useMeetingDatePicker();
  const { selectedDate } = datePicker;
  const [filter, setFilter] = useState<string>('ALL');
  const [meetings, setMeetings] = useState<MeetingResp[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [filterDropdownVisible, setFilterDropdownVisible] = useState(false);
  const isFirstLoad = useRef(true);

  const fetchMeetings = useCallback(async () => {
    try {
      let data: MeetingResp[];
      if (conversationRid) {
        data = await getMeetingsByConversationRid(conversationRid);
      } else {
        const status = filter === 'ALL' ? undefined : filter;
        const from = `${selectedDate}T00:00:00`;
        const to = `${selectedDate}T23:59:59.999`;
        data = await getMyMeetings({ status, from, to });
      }
      let list = data ?? [];
      const getEffectiveStatus = (m: MeetingResp) =>
        isMeetingExpired(m) && (m.status === 'SCHEDULED' || m.status === 'ONGOING')
          ? 'ENDED'
          : m.status;
      if (conversationRid && (filter !== 'ALL' || selectedDate)) {
        const dayStart = `${selectedDate}T00:00:00`;
        const dayEnd = `${selectedDate}T23:59:59.999`;
        list = list.filter((m) => {
          const st = m.startTime || '';
          if (filter !== 'ALL' && getEffectiveStatus(m) !== filter) return false;
          if (selectedDate && (st < dayStart || st > dayEnd)) return false;
          return true;
        });
      }
      setMeetings(list);
    } catch {
      setMeetings([]);
    }
  }, [filter, selectedDate, conversationRid]);

  useEffect(() => {
    setLoading(true);
    fetchMeetings().finally(() => {
      setLoading(false);
      isFirstLoad.current = false;
    });
  }, [fetchMeetings]);

  useFocusEffect(
    useCallback(() => {
      if (!isFirstLoad.current) {
        fetchMeetings();
      }
    }, [fetchMeetings])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMeetings();
    setRefreshing(false);
  }, [fetchMeetings]);

  const filteredMeetings = useMemo(() => {
    if (!searchKeyword.trim()) return meetings;
    const kw = searchKeyword.trim().toLowerCase();
    return meetings.filter((m) => {
      const title = (m.title ?? '').toLowerCase();
      const desc = (m.description ?? '').toLowerCase();
      return title.includes(kw) || desc.includes(kw);
    });
  }, [meetings, searchKeyword]);

  const getStatusLabel = useCallback(
    (status: string) => {
      switch (status) {
        case 'SCHEDULED':
          return t('im.meetingStatusScheduled');
        case 'ONGOING':
          return t('im.meetingStatusOngoing');
        case 'ENDED':
          return t('im.meetingStatusEnded');
        case 'CANCELLED':
          return t('im.meetingStatusCancelled');
        default:
          return status;
      }
    },
    [t]
  );

  const getFilterLabel = useCallback(
    (f: string) => {
      if (f === 'ALL') return t('message.filterAll');
      return getStatusLabel(f);
    },
    [t, getStatusLabel]
  );

  const getEffectiveStatus = useCallback((m: MeetingResp) => {
    if (isMeetingExpired(m) && (m.status === 'SCHEDULED' || m.status === 'ONGOING')) return 'ENDED';
    return m.status;
  }, []);

  return {
    ...datePicker,
    meetings: filteredMeetings,
    loading,
    refreshing,
    filter,
    setFilter,
    searchKeyword,
    setSearchKeyword,
    searchExpanded,
    setSearchExpanded,
    filterDropdownVisible,
    setFilterDropdownVisible,
    handleRefresh,
    fetchMeetings,
    getStatusLabel,
    getFilterLabel,
    getEffectiveStatus,
  };
}
