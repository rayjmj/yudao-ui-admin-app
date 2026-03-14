import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import {
  getMyNotifyMessagePage,
  getUnreadNotifyMessageList,
  updateAllNotifyMessageRead,
  parseNotifyBpmParams,
  parseNotifyReportParams,
  parseNotifyMeetingParams,
  getNotifyCategory,
  formatNotifyContent,
  type NotifyMessageVO,
} from '@/src/services/notify';
import { TABS } from '@/src/features/notify/notifyConstants';

export function useNotifyList() {
  const router = useAppRouter();
  const [list, setList] = useState<NotifyMessageVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const useFullListApiRef = useRef(true);

  const load = useCallback(async () => {
    try {
      const { list: data } = await getMyNotifyMessagePage({ pageNo: 1, pageSize: 100 });
      useFullListApiRef.current = true;
      setList(Array.isArray(data) ? data : []);
    } catch {
      useFullListApiRef.current = false;
      try {
        const unread = await getUnreadNotifyMessageList();
        setList(Array.isArray(unread) ? unread : []);
      } catch {
        setList([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useAppFocusEffect(
    useCallback(() => {
      updateAllNotifyMessageRead()
        .then(() => {
          if (useFullListApiRef.current) {
            load();
          } else {
            setList((prev) => prev.map((item) => ({ ...item, readStatus: true })));
          }
        })
        .catch(() => {});
    }, [load])
  );

  const { counts, filteredList } = useMemo(() => {
    const approval: NotifyMessageVO[] = [];
    const attendance: NotifyMessageVO[] = [];
    const report: NotifyMessageVO[] = [];
    const meeting: NotifyMessageVO[] = [];
    const other: NotifyMessageVO[] = [];
    list.forEach((msg) => {
      const cat = getNotifyCategory(msg);
      switch (cat) {
        case 'approval':
          approval.push(msg);
          break;
        case 'attendance':
          attendance.push(msg);
          break;
        case 'report':
          report.push(msg);
          break;
        case 'meeting':
          meeting.push(msg);
          break;
        default:
          other.push(msg);
      }
    });
    const counts = {
      all: list.length,
      approval: approval.length,
      attendance: attendance.length,
      report: report.length,
      meeting: meeting.length,
      other: other.length,
    };
    const tabKey = TABS[activeTab]?.key ?? 'all';
    const filtered =
      tabKey === 'all'
        ? [...list]
        : tabKey === 'approval'
          ? approval
          : tabKey === 'attendance'
            ? attendance
            : tabKey === 'report'
              ? report
              : tabKey === 'meeting'
                ? meeting
                : tabKey === 'other'
                  ? other
                  : [];
    return { counts, filteredList: filtered };
  }, [list, activeTab]);

  const onItemPress = useCallback(
    (item: NotifyMessageVO) => {
      const category = getNotifyCategory(item);
      const bpm = parseNotifyBpmParams(item);
      const reportId = parseNotifyReportParams(item);
      const meetingId = parseNotifyMeetingParams(item);

      if (bpm) {
        router.push({
          pathname: '/approval/[id]',
          params: { id: bpm.processInstanceId, ...(bpm.taskId && { taskId: bpm.taskId }) },
        });
        return;
      }
      if (reportId) {
        router.push(`/report/detail/${reportId}` as any);
        return;
      }
      if (meetingId) {
        router.push({ pathname: '/meeting/online-detail', params: { id: String(meetingId) } });
        return;
      }
      if (category === 'attendance') {
        router.push('/attendance' as any);
        return;
      }
      if (category === 'report') {
        router.push('/report' as any);
        return;
      }
      router.push({
        pathname: '/notify/detail/[id]',
        params: {
          id: String(item.id),
          title: item.templateNickname,
          content: formatNotifyContent(item),
          time: item.createTime ?? '',
        },
      });
    },
    [router]
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  return {
    loading,
    refreshing,
    activeTab,
    setActiveTab,
    counts,
    filteredList,
    onRefresh,
    onItemPress,
  };
}
