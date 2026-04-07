import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppRouter } from '@/src/platform/useAppRouter';
import {
  getMyNotifyMessagePage,
  getUnreadNotifyMessageList,
  updateNotifyMessageRead,
  parseNotifyBpmParams,
  parseNotifyReportParams,
  parseNotifyMeetingParams,
  getNotifyCategory,
  formatNotifyContent,
  type NotifyMessageVO,
} from '@/src/services/notify';
import { TABS } from '@/src/features/notify/notifyConstants';

export type NotifyFilterMode = 'all' | 'unread';

function isUnreadMsg(msg: NotifyMessageVO): boolean {
  return !msg.readStatus;
}

export function useNotifyList() {
  const router = useAppRouter();
  const [list, setList] = useState<NotifyMessageVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [filterMode, setFilterMode] = useState<NotifyFilterMode>('all');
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

  /** 点击某一条即标记已读（无论后续是否成功跳转） */
  const markItemRead = useCallback((item: NotifyMessageVO) => {
    if (item.readStatus) return;
    setList((prev) => prev.map((x) => (x.id === item.id ? { ...x, readStatus: true } : x)));
    updateNotifyMessageRead([item.id]).catch(() => {
      setList((prev) => prev.map((x) => (x.id === item.id ? { ...x, readStatus: false } : x)));
    });
  }, []);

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
      all: list.filter(isUnreadMsg).length,
      approval: approval.filter(isUnreadMsg).length,
      attendance: attendance.filter(isUnreadMsg).length,
      report: report.filter(isUnreadMsg).length,
      meeting: meeting.filter(isUnreadMsg).length,
      other: other.filter(isUnreadMsg).length,
    };
    const tabKey = TABS[activeTab]?.key ?? 'all';
    const byTab =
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
    const filtered =
      filterMode === 'unread' ? byTab.filter(isUnreadMsg) : byTab;
    return { counts, filteredList: filtered };
  }, [list, activeTab, filterMode]);

  const onItemPress = useCallback(
    (item: NotifyMessageVO) => {
      markItemRead(item);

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
    [router, markItemRead]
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
    filterMode,
    setFilterMode,
    counts,
    filteredList,
    onRefresh,
    onItemPress,
  };
}
